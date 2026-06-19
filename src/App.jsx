import React, { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://mocdgawmmjjxiotsqpyg.supabase.co";
const supabaseKey = "sb_publishable_foZhAYNvfbu5sfrSu-Yuzg_YFI451-G";
const supabase = createClient(supabaseUrl, supabaseKey);

export default function StudentApp() {
  const [students, setStudents] = useState([]);
  const [graduated, setGraduated] = useState([]);

  const [form, setForm] = useState({
    name: "",
    className: "",
    day: "",
    time: "",
    level: "",
  });

  const [editingId, setEditingId] = useState(null);

  useEffect(() => {
    fetchStudents();
    fetchGraduated();
  }, []);

  const fetchStudents = async () => {
    const { data } = await supabase.from("students").select("*");
    setStudents(data || []);
  };

  const fetchGraduated = async () => {
    const { data } = await supabase.from("graduated").select("*");
    setGraduated(data || []);
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const addStudent = async () => {
    if (!form.name) return;

    if (editingId) {
      await supabase.from("students").update(form).eq("id", editingId);
      setEditingId(null);
    } else {
      await supabase.from("students").insert([form]);
    }

    setForm({ name: "", className: "", day: "", time: "", level: "" });
    fetchStudents();
  };

  const editStudent = (student) => {
    setForm(student);
    setEditingId(student.id);
  };

  const deleteStudent = async (id) => {
    await supabase.from("students").delete().eq("id", id);
    fetchStudents();
  };

  const graduateStudent = async (student) => {
    const { id, ...rest } = student;
    await supabase.from("graduated").insert([rest]);
    await supabase.from("students").delete().eq("id", id);
    fetchStudents();
    fetchGraduated();
  };

  // ✅ Build schedule grid
  const days = ["Wednesday", "Saturday"];
  const times = ["10:00", "10:30", "11:00", "11:30", "12:00", "12:30"];

  const getStudentsForSlot = (day, time) => {
    return students.filter(s => s.day === day && s.time === time);
  };

  return (
    <div style={{ padding: 20 }}>
      <h2>Class Schedule View</h2>

      <div style={{ marginBottom: 20 }}>
        <input name="name" placeholder="Name" value={form.name} onChange={handleChange} />
        <input name="className" placeholder="Class (Echo/Pearl...)" value={form.className} onChange={handleChange} />
        <input name="day" placeholder="Day (Wednesday/Saturday)" value={form.day} onChange={handleChange} />
        <input name="time" placeholder="Time (10:00)" value={form.time} onChange={handleChange} />
        <input name="level" placeholder="Level" value={form.level} onChange={handleChange} />
        <button onClick={addStudent}>{editingId ? "Update" : "Add"}</button>
      </div>

      {days.map(day => (
        <div key={day} style={{ marginBottom: 30 }}>
          <h3>{day}</h3>
          <table border="1" cellPadding="10" style={{ width: "100%" }}>
            <thead>
              <tr>
                {times.map(time => (
                  <th key={time}>{time}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                {times.map(time => (
                  <td key={time} valign="top">
                    {getStudentsForSlot(day, time).map(s => (
                      <div key={s.id} style={{ border: "1px solid #ccc", margin: "5px", padding: "5px" }}>
                        <strong>{s.name}</strong><br />
                        {s.className} (Lv {s.level})
                        <div>
                          <button onClick={() => editStudent(s)}>Edit</button>
                          <button onClick={() => deleteStudent(s.id)}>X</button>
                          <button onClick={() => graduateStudent(s)}>✓</button>
                        </div>
                      </div>
                    ))}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      ))}

      <h3>Graduated</h3>
      <ul>
        {graduated.map(s => (
          <li key={s.id}>{s.name} ({s.className})</li>
        ))}
      </ul>
    </div>
  );
}