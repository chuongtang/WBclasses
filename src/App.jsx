import React, { useState, useEffect } from "react";

import { supabase } from './utils/supabase'

const readStoredState = (key, fallback = []) => {
  if (typeof window === "undefined") return fallback;

  try {
    const storedValue = window.localStorage.getItem(key);
    return storedValue ? JSON.parse(storedValue) : fallback;
  } catch (error) {
    return fallback;
  }
};

export default function StudentApp() {
  const [students, setStudents] = useState(() => readStoredState("students", []));
  const [graduated, setGraduated] = useState(() => readStoredState("graduated", []));
  const [submitError, setSubmitError] = useState("");

  const classes = ["Echo", "Pearl", "Saffi", "Sculli"];
  const days = ["Wednesday", "Saturday"];
  const times = ["10:00", "10:30", "11:00", "11:30", "12:00", "12:30"];

  const classColors = {
    Echo: "#cce5ff",
    Pearl: "#d4edda",
    Saffi: "#e2d5f6",
    Sculli: "#fff3cd"
  };

  // ✅ normalize helpers
  const normalizeDay = (day) => {
    if (!day) return "";
    const d = day.toLowerCase();
    if (d.startsWith("wed")) return "Wednesday";
    if (d.startsWith("sat")) return "Saturday";
    return day;
  };

  const normalizeTime = (time) => {
    if (!time) return "";
    let t = time.toLowerCase().replace("am", "").replace("pm", "").trim();

    // handle "10" -> "10:00"
    if (/^\d{1,2}$/.test(t)) return t.padStart(2, "0") + ":00";

    // handle "10:3" -> "10:30"
    const parts = t.split(":");
    if (parts.length === 2) {
      let h = parts[0].padStart(2, "0");
      let m = parts[1].padEnd(2, "0");
      return `${h}:${m}`;
    }

    return time;
  };

  const [form, setForm] = useState({
    name: "",
    className: "Echo",
    day: "Wednesday",
    time: "10:00",
    level: "",
  });

  useEffect(() => {
    window.localStorage.setItem("students", JSON.stringify(students));
  }, [students]);

  useEffect(() => {
    window.localStorage.setItem("graduated", JSON.stringify(graduated));
  }, [graduated]);

  useEffect(() => {
    fetchStudents();
    fetchGraduated();
  }, []);

  const fetchStudents = async () => {
    const { data } = await supabase.from("students").select("*");

    // ✅ normalize incoming data
    const normalized = (data || []).map(s => ({
      ...s,
      day: normalizeDay(s.day),
      time: normalizeTime(s.time)
    }));

    const merged = normalized.map(s => ({
      ...s,
      day: normalizeDay(s.day),
      time: normalizeTime(s.time)
    }));

    setStudents(merged);
  };

  const fetchGraduated = async () => {
    const { data } = await supabase.from("graduated").select("*");
    const normalized = (data || []).map((student) => ({
      ...student,
      day: normalizeDay(student.day),
      time: normalizeTime(student.time)
    }));

    setGraduated((currentGraduated) => {
      const merged = [
        ...currentGraduated,
        ...normalized.filter((student) => !currentGraduated.some((existing) => existing.id === student.id))
      ];

      return merged;
    });
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const addStudent = async () => {
    if (!form.name) return;

    // ✅ normalize before save
    const normalizedForm = {
      ...form,
      day: normalizeDay(form.day),
      time: normalizeTime(form.time)
    };

    await supabase.from("students").insert([normalizedForm]);

    setForm({ name: "", className: "Echo", day: "Wednesday", time: "10:00", level: "" });
    fetchStudents();
  };

  const handleGraduateStudent = async (student) => {
    const { id, ...rest } = student;
    const normalizedStudent = {
      ...student,
      day: normalizeDay(student.day),
      time: normalizeTime(student.time)
    };
    const localGraduatedStudent = {
      ...normalizedStudent,
      id: id || `${rest.name}-${Date.now()}`,
    };
    const remoteGraduatedStudent = {
      name: rest.name,
      day: normalizeDay(rest.day),
      time: normalizeTime(rest.time),
      level: rest.level,
    };

    setStudents((currentStudents) => currentStudents.filter((studentItem) => studentItem.id !== id));
    setGraduated((currentGraduated) => [localGraduatedStudent, ...currentGraduated]);

    try {
      const { error: graduateError } = await supabase.from("graduated").insert([remoteGraduatedStudent]);
      if (graduateError) throw graduateError;

      const { error: deleteError } = await supabase.from("students").delete().eq("id", id);
      if (deleteError) throw deleteError;
    } catch (error) {
      setSubmitError(
        "Saved locally for now. In Supabase, add an INSERT policy for the graduated table so graduation can be saved there."
      );
      return;
    }

    fetchStudents();
  };

  const getGroupedStudents = (day, time) => {
    const slotStudents = students.filter(s => !s.graduated && s.day === day && s.time === time);
    const grouped = {};
    slotStudents.forEach(s => {
      if (!grouped[s.className]) grouped[s.className] = [];
      grouped[s.className].push(s);
    });
    return grouped;
  };

  const unassignedStudents = students.filter(
    s => !s.graduated && (!days.includes(s.day) || !times.includes(s.time))
  );

  return (
    <div style={{ padding: 20 }}>
      <h2>Schedule + Graduate</h2>

      {submitError ? <p style={{ color: "crimson" }}>{submitError}</p> : null}

      <div style={{ marginBottom: 20 }}>
        <input name="name" placeholder="Name" value={form.name} onChange={handleChange} />

        <select name="className" value={form.className} onChange={handleChange}>
          {classes.map(c => <option key={c}>{c}</option>)}
        </select>

        <select name="day" value={form.day} onChange={handleChange}>
          {days.map(d => <option key={d}>{d}</option>)}
        </select>

        <select name="time" value={form.time} onChange={handleChange}>
          {times.map(t => <option key={t}>{t}</option>)}
        </select>

        <input name="level" placeholder="Level" value={form.level} onChange={handleChange} />

        <button onClick={addStudent}>Add</button>
      </div>

      {unassignedStudents.length > 0 && (
        <div style={{ marginBottom: 30, border: "2px solid orange", padding: 10 }}>
          <h3>⚠️ Unassigned Students</h3>
          {unassignedStudents.map(s => (
            <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <span>{s.name} ({s.className}) - {s.day} / {s.time}</span>
              <button onClick={() => handleGraduateStudent(s)}>Graduate</button>
            </div>
          ))}
        </div>
      )}

      {days.map(day => (
        <div key={day} style={{ marginBottom: 30 }}>
          <h3>{day}</h3>
          <table border="1" cellPadding="10" style={{ width: "100%" }}>
            <thead>
              <tr>
                {times.map(time => <th key={time}>{time}</th>)}
              </tr>
            </thead>
            <tbody>
              <tr>
                {times.map(time => {
                  const grouped = getGroupedStudents(day, time);

                  return (
                    <td key={time} style={{ verticalAlign: "top", minHeight: "100px" }}>
                      {Object.keys(grouped).map(className => (
                        <div key={className} style={{ marginBottom: "10px", backgroundColor: classColors[className] || "#f8f9fa", padding: "5px", borderRadius: "5px" }}>
                          <strong>{className}</strong>
                          {grouped[className].map(s => (
                            <div key={s.id} style={{ marginLeft: 10, display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                              <span>- {s.name} (Lv {s.level})</span>
                              <button onClick={() => handleGraduateStudent(s)}>Graduate</button>
                            </div>
                          ))}
                        </div>
                      ))}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      ))}

      <h3>Graduated</h3>
      <ul>
        {graduated.map(s => (
          <li
            key={s.id}
            style={{
              backgroundColor: classColors[s.className] || "#f8f9fa",
              padding: "4px 8px",
              marginBottom: 4,
              borderRadius: 4,
            }}
          >
            {s.name} ({s.className}) - {s.day} / {s.time}
          </li>
        ))}
      </ul>
    </div>
  );
}


