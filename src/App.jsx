import React, { useState, useEffect } from "react";
// import { createClient } from "@supabase/supabase-js";
import { supabase } from './utils/supabase'

const getLocalStudents = () => {
  if (typeof window === "undefined") return [];

  try {
    return JSON.parse(localStorage.getItem("students-fallback") || "[]");
  } catch {
    return [];
  }
};

const saveLocalStudents = (studentsToSave) => {
  if (typeof window === "undefined") return;
  localStorage.setItem("students-fallback", JSON.stringify(studentsToSave));
};

const getLocalAuthCredentials = () => {
  if (typeof window === "undefined") return null;

  try {
    return JSON.parse(localStorage.getItem("supabase-demo-auth") || "null");
  } catch {
    return null;
  }
};

const saveLocalAuthCredentials = (email, password) => {
  if (typeof window === "undefined") return;
  localStorage.setItem("supabase-demo-auth", JSON.stringify({ email, password }));
};

const ensureSupabaseSession = async () => {
  const existingCredentials = getLocalAuthCredentials();
  const email = existingCredentials?.email || `wbclasses+${Date.now()}@example.com`;
  const password = existingCredentials?.password || `WbClasses-${Math.random().toString(36).slice(2)}!`;

  if (!existingCredentials) {
    saveLocalAuthCredentials(email, password);
  }

  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (!signInError) return;

  if (signInError.message.includes("Invalid login credentials")) {
    const { error: signUpError } = await supabase.auth.signUp({ email, password });
    if (signUpError && !signUpError.message.includes("User already registered")) {
      throw signUpError;
    }
  } else {
    throw signInError;
  }
};

export default function StudentApp() {
  const [students, setStudents] = useState([]);
  const [graduated, setGraduated] = useState([]);
  const [draggedStudent, setDraggedStudent] = useState(null);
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
    const fallbackStudents = getLocalStudents();
    if (fallbackStudents.length > 0) {
      setStudents(fallbackStudents.map(s => ({
        ...s,
        day: normalizeDay(s.day),
        time: normalizeTime(s.time)
      })));
    }

    fetchStudents();
    fetchGraduated();
  }, []);

  const fetchStudents = async () => {
    const localStudents = getLocalStudents();
    const { data, error } = await supabase.from("students").select("*");

    if (error) {
      const normalizedLocal = localStudents.map(s => ({
        ...s,
        day: normalizeDay(s.day),
        time: normalizeTime(s.time)
      }));
      setStudents(normalizedLocal);
      return;
    }

    const normalized = (data || []).map(s => ({
      ...s,
      day: normalizeDay(s.day),
      time: normalizeTime(s.time)
    }));

    const merged = [
      ...normalized,
      ...localStudents.filter(localStudent => !normalized.some(remoteStudent => remoteStudent.id === localStudent.id))
    ].map(s => ({
      ...s,
      day: normalizeDay(s.day),
      time: normalizeTime(s.time),
      graduated: Boolean(s.graduated)
    }));

    setStudents(merged);
  };

  const fetchGraduated = async () => {
    const { data } = await supabase.from("graduated").select("id, name, day, time, level");
    const normalized = (data || []).map((item) => ({
      ...item,
      className: item.className || item.class_name || item.class || "",
      day: normalizeDay(item.day),
      time: normalizeTime(item.time)
    }));
    setGraduated(normalized);
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const addStudent = async () => {
    if (!form.name) return;

    const normalizedForm = {
      ...form,
      day: normalizeDay(form.day),
      time: normalizeTime(form.time)
    };

    try {
      await ensureSupabaseSession();
    } catch {
      // Continue with the insert attempt and surface the real Supabase error if it fails.
    }

    const { data, error } = await supabase
      .from("students")
      .insert([normalizedForm])
      .select();

    if (error) {
      const fallbackStudent = {
        ...normalizedForm,
        id: `local-${Date.now()}`,
      };
      const existingLocalStudents = getLocalStudents();
      const nextLocalStudents = [fallbackStudent, ...existingLocalStudents];
      saveLocalStudents(nextLocalStudents);
      setStudents(nextLocalStudents.map((s) => ({
        ...s,
        day: normalizeDay(s.day),
        time: normalizeTime(s.time)
      })));
      setSubmitError(
        "Saved locally for now because Supabase is blocking inserts. Update the students table policy to allow writes."
      );
      return;
    }

    setSubmitError("");
    setForm({ name: "", className: "Echo", day: "Wednesday", time: "10:00", level: "" });
    if (data?.[0]) {
      setStudents((current) => [data[0], ...current]);
    }
    fetchStudents();
  };

  const handleDragStart = (student) => {
    setDraggedStudent(student);
  };

  const handleDropSlot = async (day, time) => {
    if (!draggedStudent) return;

    await supabase
      .from("students")
      .update({ day: normalizeDay(day), time: normalizeTime(time) })
      .eq("id", draggedStudent.id);

    setDraggedStudent(null);
    fetchStudents();
  };

  const handleDropGraduate = async () => {
    if (!draggedStudent) return;
    const { id, ...rest } = draggedStudent;
    const localGraduatedStudent = {
      ...rest,
      day: normalizeDay(rest.day),
      time: normalizeTime(rest.time)
    };
    const remoteGraduatedStudent = {
      name: rest.name,
      day: normalizeDay(rest.day),
      time: normalizeTime(rest.time),
      level: rest.level,
    };

    try {
      const { error: graduateError } = await supabase.from("graduated").insert([remoteGraduatedStudent]);
      if (graduateError) throw graduateError;

      const { error: deleteError } = await supabase.from("students").delete().eq("id", id);
      if (deleteError) throw deleteError;
    } catch (error) {
      const nextGraduated = [localGraduatedStudent, ...graduated];
      const nextStudents = students.map((student) =>
        student.id === id ? { ...student, graduated: true } : student
      );
      setGraduated(nextGraduated);
      setStudents(nextStudents);
      setSubmitError(
        "Saved locally for now. In Supabase, add an INSERT policy for the graduated table so drag-to-graduate can write there."
      );
      setDraggedStudent(null);
      return;
    }

    const nextStudents = students.map((student) =>
      student.id === id ? { ...student, graduated: true } : student
    );
    setStudents(nextStudents);
    setDraggedStudent(null);
    fetchStudents();
    fetchGraduated();
  };

  const allowDrop = (e) => e.preventDefault();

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
      <h2>Drag & Drop Schedule + Graduate</h2>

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

      {submitError && (
        <div style={{ color: "crimson", marginBottom: 12 }}>{submitError}</div>
      )}

      {unassignedStudents.length > 0 && (
        <div style={{ marginBottom: 30, border: "2px solid orange", padding: 10 }}>
          <h3>⚠️ Unassigned Students</h3>
          {unassignedStudents.map(s => (
            <div key={s.id} draggable onDragStart={() => handleDragStart(s)} style={{ cursor: "grab" }}>
              {s.name} ({s.className}) - {s.day} / {s.time}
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
                    <td
                      key={time}
                      onDrop={() => handleDropSlot(day, time)}
                      onDragOver={allowDrop}
                      style={{ verticalAlign: "top", minHeight: "100px" }}
                    >
                      {Object.keys(grouped).map(className => (
                        <div key={className} style={{ marginBottom: "10px", backgroundColor: classColors[className] || "#f8f9fa", padding: "5px", borderRadius: "5px" }}>
                          <strong>{className}</strong>
                          {grouped[className].map(s => (
                            <div key={s.id} draggable onDragStart={() => handleDragStart(s)} style={{ cursor: "grab", marginLeft: 10 }}>
                              - {s.name} (Lv {s.level})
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

      <div onDrop={handleDropGraduate} onDragOver={allowDrop} style={{ border: "2px dashed red", padding: 20, textAlign: "center", marginTop: 30 }}>
        <h3>🎓 Drag here to Graduate</h3>
      </div>

      <h3>Graduated</h3>
      <ul>
        {graduated.map(s => (
          <li key={s.id}>
            {s.name} ({s.className || s.class_name || s.class || ""}) - {s.day || ""} {s.time ? `at ${s.time}` : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}


