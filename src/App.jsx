import React, { useState } from "react";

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

  const [editingIndex, setEditingIndex] = useState(null);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const addStudent = () => {
    if (!form.name) return;

    if (editingIndex !== null) {
      const updated = [...students];
      updated[editingIndex] = form;
      setStudents(updated);
      setEditingIndex(null);
    } else {
      setStudents([...students, form]);
    }

    setForm({ name: "", className: "", day: "", time: "", level: "" });
  };

  const editStudent = (index) => {
    setForm(students[index]);
    setEditingIndex(index);
  };

  const deleteStudent = (index) => {
    setStudents(students.filter((_, i) => i !== index));
  };

  const graduateStudent = (index) => {
    const student = students[index];
    setStudents(students.filter((_, i) => i !== index));
    setGraduated([...graduated, student]);
  };

  return (
    <div style={{ padding: 20 }}>
      <h2>Student Manager (Excel-style)</h2>

      <div style={{ marginBottom: 20 }}>
        <input name="name" placeholder="Name" value={form.name} onChange={handleChange} />
        <input name="className" placeholder="Class (Echo/Pearl...)" value={form.className} onChange={handleChange} />
        <input name="day" placeholder="Day (Wed/Sat)" value={form.day} onChange={handleChange} />
        <input name="time" placeholder="Time (10:00)" value={form.time} onChange={handleChange} />
        <input name="level" placeholder="Level" value={form.level} onChange={handleChange} />
        <button onClick={addStudent}>{editingIndex !== null ? "Update" : "Add"}</button>
      </div>

      <h3>Active Students</h3>
      <table border="1" cellPadding="5">
        <thead>
          <tr>
            <th>Name</th>
            <th>Class</th>
            <th>Day</th>
            <th>Time</th>
            <th>Level</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {students.map((s, i) => (
            <tr key={i}>
              <td>{s.name}</td>
              <td>{s.className}</td>
              <td>{s.day}</td>
              <td>{s.time}</td>
              <td>{s.level}</td>
              <td>
                <button onClick={() => editStudent(i)}>Edit</button>
                <button onClick={() => deleteStudent(i)}>Delete</button>
                <button onClick={() => graduateStudent(i)}>Graduate</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3 style={{ marginTop: 30 }}>Graduated Students</h3>
      <table border="1" cellPadding="5">
        <thead>
          <tr>
            <th>Name</th>
            <th>Class</th>
            <th>Day</th>
            <th>Time</th>
            <th>Level</th>
          </tr>
        </thead>
        <tbody>
          {graduated.map((s, i) => (
            <tr key={i}>
              <td>{s.name}</td>
              <td>{s.className}</td>
              <td>{s.day}</td>
              <td>{s.time}</td>
              <td>{s.level}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}