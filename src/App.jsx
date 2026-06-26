import React, { useState, useEffect } from "react";

import { supabase } from './utils/supabase'

export default function StudentApp() {
  const [students, setStudents] = useState([]);
  const [graduated, setGraduated] = useState([]);
  const [submitError, setSubmitError] = useState("");
  const [graduationSelection, setGraduationSelection] = useState(null);
  const [showGraduationModal, setShowGraduationModal] = useState(false);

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
    const d = day.toString().trim().toLowerCase();
    if (d.startsWith("wed")) return "Wednesday";
    if (d.startsWith("sat")) return "Saturday";
    return day.toString().trim();
  };

  const normalizeTime = (time) => {
    if (!time) return "";
    let t = time.toString().trim().toLowerCase().replace("am", "").replace("pm", "").trim();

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
    fetchStudents();
    fetchGraduated();
  }, []);

  const fetchStudents = async () => {
    const { data, error } = await supabase.from("students").select("*").order("id", { ascending: true });
    if (error) {
      setSubmitError(`Unable to load students: ${error.message || error}`);
      return;
    }

    const normalized = (data || []).map(s => ({
      ...s,
      day: normalizeDay(s.day),
      time: normalizeTime(s.time),
    }));

    setStudents(normalized);
  };

  const fetchGraduated = async () => {
    const { data, error } = await supabase.from("graduated").select("*");
    if (error) {
      setSubmitError(`Unable to load graduated students: ${error.message || error}`);
      return;
    }

    const normalized = (data || []).map((student) => ({
      ...student,
      day: normalizeDay(student.day),
      time: normalizeTime(student.time),
    }));

    setGraduated(normalized);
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

  const openGraduationSelection = (slotKey, className, studentsForClass) => {
    setGraduationSelection({
      slotKey,
      className,
      studentId: String(studentsForClass[0]?.id || ""),
    });
    setShowGraduationModal(true);
  };

  const handleGraduationSelectionChange = (e) => {
    setGraduationSelection((currentSelection) => currentSelection ? {
      ...currentSelection,
      studentId: e.target.value,
    } : currentSelection);
  };

  const confirmGraduation = async () => {
    if (!graduationSelection?.studentId) return;

    const selectedStudent = students.find((student) => String(student.id) === String(graduationSelection.studentId));
    if (!selectedStudent) return;

    await handleGraduateStudent(selectedStudent);
    setGraduationSelection(null);
    setShowGraduationModal(false);
  };

  const renderClassGraduationBlock = (slotKey, className, studentsForClass) => {
    return (
      <div
        key={className}
        style={{
          marginBottom: "10px",
          backgroundColor: classColors[className] || "#f8f9fa",
          padding: "5px",
          borderRadius: "5px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <strong>{className}</strong>
          <button onClick={() => openGraduationSelection(slotKey, className, studentsForClass)}>
            Graduate
          </button>
        </div>

        <ul style={{ margin: "6px 0 0 14px", padding: 0 }}>
          {studentsForClass.map((student) => (
            <li key={student.id} style={{ listStyle: "none", marginBottom: 2 }}>
              {student.name} (Lv {student.level})
            </li>
          ))}
        </ul>
      </div>
    );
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

      {showGraduationModal && graduationSelection ? (
        <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ backgroundColor: "white", padding: 20, borderRadius: 8, minWidth: 280 }}>
            <h3 style={{ marginTop: 0 }}>Graduate student</h3>
            <p style={{ marginTop: 0 }}>{graduationSelection.className}</p>
            <label htmlFor={`graduate-${graduationSelection.slotKey}-${graduationSelection.className}`} style={{ display: "block", fontSize: 12, marginBottom: 2 }}>
              Select student to graduate
            </label>
            <select
              id={`graduate-${graduationSelection.slotKey}-${graduationSelection.className}`}
              value={graduationSelection.studentId || ""}
              onChange={handleGraduationSelectionChange}
            >
              <option value="">Select student</option>
              {students
                .filter((student) => student.className === graduationSelection.className && !student.graduated)
                .map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name} (Lv {student.level})
                  </option>
                ))}
            </select>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
              <button onClick={() => { setShowGraduationModal(false); setGraduationSelection(null); }}>
                Cancel
              </button>
              <button onClick={confirmGraduation}>
                Confirm graduation
              </button>
            </div>
          </div>
        </div>
      ) : null}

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
          {Object.entries(unassignedStudents.reduce((groups, student) => {
            if (!groups[student.className]) groups[student.className] = [];
            groups[student.className].push(student);
            return groups;
          }, {})).map(([className, classStudents]) => renderClassGraduationBlock(`unassigned-${className}`, className, classStudents))}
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
                      {Object.keys(grouped).map(className => renderClassGraduationBlock(`${day}-${time}-${className}`, className, grouped[className]))}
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


