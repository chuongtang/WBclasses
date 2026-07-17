import React, { useState, useEffect, useRef, useMemo } from "react";

import './App.css';
import { supabase } from './utils/supabase'
import CurrentWeekNumber from './CurrentWeek';

export default function StudentApp() {

  const ownerUserPass = import.meta.env.VITE_PASSWORD;
  const [students, setStudents] = useState([]);
  const [graduated, setGraduated] = useState([]);
  const [submitError, setSubmitError] = useState("");
  const [graduationSelection, setGraduationSelection] = useState(null);
  const [showGraduationModal, setShowGraduationModal] = useState(false);
  const [showUserSelectionModal, setShowUserSelectionModal] = useState(false);
  const [password, setPassword] = useState("");
  const [isOwner, setIsOwner] = useState(false);
  // const [weekNumbers, setWeekNumbers] = useState({});
  const graduatedFetchRef = useRef(0);

  const classes = ["Echo", "Pearl", "Saffi", "Sculli"];
  const days = ["Monday","Wednesday", "Saturday"];
  const times = ["08:30", "09:00", "09:30","10:00", "10:30", "11:00", "11:30", "12:00", "12:30"];

  const classColors = {
    Echo: "#cce5ff",
    Pearl: "#d4edda",
    Saffi: "#e2d5f6",
    Sculli: "#fff3cd"
  };


const getISOWeekNumber = () => {
const d = new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()));
const dayNum = d.getUTCDay() || 7;
d.setUTCDate(d.getUTCDate() + 4 - dayNum);
const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
};

const Currentweek = useMemo(() => getISOWeekNumber(new Date()), []);
  // const getCurrentWeekNumber = () => {
  //   const now = new Date();
  //   const startOfYear = new Date(now.getFullYear(), 0, 1);
  //   const daysPassed = Math.floor((now - startOfYear) / (24 * 60 * 60 * 1000));
  //   return Math.ceil((daysPassed + startOfYear.getDay() + 1) / 7);
  // };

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

  const normalizeStudent = (student) => ({
    ...student,
    className: student.className || student.classname || student.class_name || "",
    day: normalizeDay(student.day),
    time: normalizeTime(student.time),
  });

  const readPersistedGraduatedStudents = () => {
    if (typeof window === "undefined") return [];

    try {
      const storedValue = window.localStorage.getItem("wbclasses.graduated");
      return storedValue ? JSON.parse(storedValue) : [];
    } catch {
      return [];
    }
  };

  const writePersistedGraduatedStudents = (students) => {
    if (typeof window === "undefined") return;

    try {
      window.localStorage.setItem("wbclasses.graduated", JSON.stringify(students));
    } catch {
      // Ignore storage failures so the app keeps working.
    }
  };

  const mergeGraduatedStudents = (remoteStudents, localStudents) => {
    const merged = [...localStudents];
    const seenKeys = new Set(merged.map((student) => student.id || `${student.name}-${student.day}-${student.time}-${student.className}`));

    remoteStudents.forEach((student) => {
      const normalizedStudent = normalizeStudent(student);
      const key = normalizedStudent.id || `${normalizedStudent.name}-${normalizedStudent.day}-${normalizedStudent.time}-${normalizedStudent.className}`;
      if (!seenKeys.has(key)) {
        merged.push(normalizedStudent);
        seenKeys.add(key);
      }
    });

    return merged;
  };

  const [form, setForm] = useState({
    name: "",
    className: "Pearl",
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

    const normalized = (data || []).map(normalizeStudent);

    setStudents(normalized);
  };

  const fetchGraduated = async () => {
    const requestId = ++graduatedFetchRef.current;
    const persistedGraduatedStudents = readPersistedGraduatedStudents();
    const normalizedPersistedStudents = persistedGraduatedStudents.map(normalizeStudent);

    if (normalizedPersistedStudents.length > 0) {
      setGraduated(normalizedPersistedStudents);
    }

    const { data, error } = await supabase.from("graduated").select("*");
    if (requestId !== graduatedFetchRef.current) {
      return;
    }

    if (error) {
      if (normalizedPersistedStudents.length === 0) {
        setSubmitError(`Unable to load graduated students: ${error.message || error}`);
      }
      return;
    }

    const normalizedRemoteStudents = (data || []).map(normalizeStudent);
    const mergedGraduatedStudents = mergeGraduatedStudents(normalizedRemoteStudents, normalizedPersistedStudents);

    setGraduated(mergedGraduatedStudents);
    writePersistedGraduatedStudents(mergedGraduatedStudents);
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

    setForm({ name: "", className: "Pearl", day: "Monday", time: "09:00", level: "" });
    fetchStudents();
  };

  const handleGraduateStudent = async (student) => {
    const { id, ...rest } = student;
    const normalizedStudent = normalizeStudent(student);
    const localGraduatedStudent = {
      ...normalizedStudent,
      id: id || `${rest.name}-${Date.now()}`,
    };
    const remoteGraduatedStudent = {
      name: normalizedStudent.name,
      className: normalizedStudent.className,
      day: normalizedStudent.day,
      time: normalizedStudent.time,
      level: normalizedStudent.level,
    };

    setStudents((currentStudents) => currentStudents.filter((studentItem) => studentItem.id !== id));
    setGraduated((currentGraduated) => {
      const nextGraduatedStudents = [localGraduatedStudent, ...currentGraduated];
      // writePersistedGraduatedStudents(nextGraduatedStudents);
      return nextGraduatedStudents;
    });

    try {
      const { error: graduateError } = await supabase.from("graduated").insert([remoteGraduatedStudent]);
      if (graduateError) throw graduateError;

      const { error: deleteError } = await supabase.from("students").delete().eq("id", id);
      if (deleteError) throw deleteError;
    } catch (error) {
      setSubmitError("");
      return;
    }

    fetchStudents();
  };

  const openGraduationSelection = (slotKey, className, studentsForClass, day = "", time = "") => {
    setGraduationSelection({
      slotKey,
      className,
      day,
      time,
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

  const openUserSelectionModal = () => {
    setPassword("");
    setShowUserSelectionModal(true);
  };

  const handlePasswordChange = (e) => {
    setPassword(e.target.value);
  };

  // const handleWeekNumberChange = (slotKey, value) => {
  //   setWeekNumbers((currentWeekNumbers) => ({
  //     ...currentWeekNumbers,
  //     [slotKey]: value,
  //   }));
  // };

  const checkPassword = () => {
    if (!password.trim()) return;
    {password===ownerUserPass ? setIsOwner(true) : setIsOwner(false)}
    setShowUserSelectionModal(false);
  };

  const confirmGraduation = async () => {
    if (!graduationSelection?.studentId) return;

    const selectedStudent = students.find((student) => String(student.id) === String(graduationSelection.studentId));
    if (!selectedStudent) return;

    await handleGraduateStudent(selectedStudent);
    setGraduationSelection(null);
    setShowGraduationModal(false);
  };

  const renderClassGraduationBlock = (slotKey, className, studentsForClass, day = "", time = "") => {
    // const currentWeekValue = getCurrentWeekNumber();

    return (
      <div
        key={className}
        className="App-classCard"
        style={{
          backgroundColor: classColors[className] || "#f8f9fa",
        }}
      >
        <div className="App-classHeader">
          <strong>{className}</strong>
          {/* {isOwner && (
            <input
              type="number"
              min="1"
              value={weekNumbers[slotKey] ?? currentWeekValue}
              onChange={(e) => handleWeekNumberChange(slotKey, e.target.value)}
              placeholder="Week"
              style={{ marginLeft: 8, width: 62, fontSize: 12, padding: "2px 4px" }}
            />
          )} */}
          <span style={{ marginLeft: 8, fontSize: 12, color: "#555" }}>
            ∑:{studentsForClass.length} 
          </span>
          {isOwner && (
            <button onClick={() => openGraduationSelection(slotKey, className, studentsForClass, day, time)}>
              Graduate
            </button>
          )}
        </div>

        <ul className="App-classList">
          {studentsForClass.map((student) => (
            <li key={student.id} style={{ listStyleType: "disc", marginLeft: 16 }}>
              {student.name}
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
    <div className="App-shell">
      <button className="App-floatingButton" type="button" onClick={openUserSelectionModal}>
        Edit
      </button>

      <h2 className="App-title">Schedule + Graduate</h2>
<CurrentWeekNumber/>
      {submitError ? <p style={{ color: "crimson" }}>{submitError}</p> : null}

      {showUserSelectionModal ? (
        <div className="App-modalBackdrop">
          <div className="App-modal" role="dialog" aria-labelledby="user-selection-title">
            <h3 id="user-selection-title" style={{ marginTop: 0 }}>User selection</h3>
            <p style={{ marginTop: 1 }}>Enter the password to continue.</p>
            <label htmlFor="user-selection" style={{ display: "block", fontSize: 12, marginBottom: 2 }}>
              Password
            </label>
            <input
              id="user-selection"
              type="password"
              value={password}
              onChange={handlePasswordChange}
              placeholder="Enter password"
            />
            <div className="App-modalActions">
              <button onClick={() => setShowUserSelectionModal(false)}>
                Close
              </button>
              <button onClick={checkPassword}>
                Confirm
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {showGraduationModal && graduationSelection ? (
        <div className="App-modalBackdrop">
          <div className="App-modal">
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
                .filter((student) => {
                  if (student.graduated) return false;
                  if (student.className !== graduationSelection.className) return false;
                  if (student.day !== graduationSelection.day) return false;
                  if (student.time !== graduationSelection.time) return false;
                  return true;
                })
                .map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name}
                  </option>
                ))}
            </select>
            <div className="App-modalActions">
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

      {isOwner &&<div className="App-form">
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
        <input name="level" placeholder="Notes" value={form.level} onChange={handleChange} />
        <button onClick={addStudent}>Add</button>
      </div>}

      {unassignedStudents.length > 0 && (
        <div className="App-section" style={{ border: "2px solid orange", padding: 10 }}>
          <h3>⚠️ Unassigned Students</h3>
          {Object.entries(unassignedStudents.reduce((groups, student) => {
            if (!groups[student.className]) groups[student.className] = [];
            groups[student.className].push(student);
            return groups;
          }, {})).map(([className, classStudents]) => renderClassGraduationBlock(`unassigned-${className}`, className, classStudents))}
        </div>
      )}

      {days.map(day => {
        const visibleTimes = times.filter((time) => {
          const grouped = getGroupedStudents(day, time);
          return Object.keys(grouped).length > 0;
        });

        return (
          <div key={day} className="App-section">
            <h3>{day}</h3>
            <div className="App-scheduleWrapper">
              <table className="App-scheduleTable">
                <thead>
                  <tr>
                    {visibleTimes.map(time => <th key={time}>{time}</th>)}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    {visibleTimes.map(time => {
                      const grouped = getGroupedStudents(day, time);

                      return (
                        <td key={time} style={{ verticalAlign: "top", minHeight: "100px" }}>
                          {Object.keys(grouped).map(className => renderClassGraduationBlock(`${day}-${time}-${className}`, className, grouped[className], day, time))}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        );
      })}

      <div className="App-section">
        <h3>Moved 👋 students</h3>
        {graduated.length > 0 ? (
          <div className="App-scheduleWrapper">
            <table className="App-scheduleTable"
            >
              <thead>
                <tr>
                  <th>Class</th>
                  <th>Day</th>
                  <th>Time</th>
                  <th>Students</th>
                  <th>Levels</th>
                </tr>
              </thead>
              <tbody>
                {Object.values(graduated.reduce((groups, student) => {
                  const className = student.className || student.classname || "";
                  const key = `${className}||${student.day}||${student.time}`;
                  if (!groups[key]) {
                    groups[key] = {
                      className,
                      day: student.day,
                      time: student.time,
                      students: [],
                      levels: [],
                    };
                  }
                  groups[key].students.push(student.name);
                  groups[key].levels.push(student.level || "");
                  return groups;
                }, {})).map((group, index) => (
                  <tr key={`${group.className}-${group.day}-${group.time}-${index}`}>
                    <td
                    style={{
          backgroundColor: classColors[group.className] || "#f8f9fa",
        }}
                    >{group.className}</td>
                    <td>{group.day}</td>
                    <td>{group.time}</td>
                    <td>{group.students.join(", ")}</td>
                    <td>{group.levels.filter(Boolean).join(", ") || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No graduated students yet.</p>
        )}
      </div>
    </div>
  );
}


