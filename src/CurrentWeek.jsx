import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "./utils/supabase";

/**
 * Get ISO week number (1–53)
 */
function getISOWeekNumber(date = new Date()) {
  const tempDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));

  // Set to nearest Thursday: current date + 4 - current day number (Sunday = 0)
  const dayNum = tempDate.getUTCDay() || 7;
  tempDate.setUTCDate(tempDate.getUTCDate() + 4 - dayNum);

  // Year of the week
  const yearStart = new Date(Date.UTC(tempDate.getUTCFullYear(), 0, 1));

  // Calculate full weeks to the date
  const weekNo = Math.ceil(((tempDate - yearStart) / 86400000 + 1) / 7);

  return weekNo;
}

export default function CurrentWeekNumber() {
  const [weekNumberRows, setWeekNumberRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");
  const weekNumber = useMemo(() => getISOWeekNumber(new Date()), []);
   const [formula, setFormula] = useState("Current week + 7");

  const result = useMemo(() => evaluateFormula(formula), [formula]);
// Simple parser for expressions like "Current week + 7"
function evaluateFormula(input) {
  if (!input) return null;

  const currentWeek = getISOWeekNumber();

  // Replace "Current week" with number
  let expr = input.toLowerCase().replace(/current week/g, currentWeek);

  // Allow only numbers, +, -, spaces
  if (!/^[0-9+\-\s]+$/.test(expr)) {
    return "Invalid formula";
  }

  try {
    // Safe evaluation (only math)
    // eslint-disable-next-line no-new-func
    const result = Function(`"use strict"; return (${expr})`)();
    return result;
  } catch {
    return "Error";
  }
}


  const groupedRowsByLessonDay = useMemo(() => {
    const groups = {};
    weekNumberRows.forEach((row) => {
      const day = row.lesson_day || "Unspecified";
      const time = row.lesson_time || "";
      if (!groups[day]) {
        groups[day] = {};
      }
      if (!groups[day][time]) {
        groups[day][time] = [];
      }
      groups[day][time].push(row);
    });
    return groups;
  }, [weekNumberRows]);

  const sortedLessonDays = useMemo(() => {
    const dayOrder = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    return Object.keys(groupedRowsByLessonDay).sort((a, b) => {
      const ai = dayOrder.indexOf(a);
      const bi = dayOrder.indexOf(b);
      if (ai === -1 || bi === -1) return a.localeCompare(b);
      return ai - bi;
    });
  }, [groupedRowsByLessonDay]);

  const classColors = {
    Echo: "#cce5ff",
    Pearl: "#d4edda",
    Saffi: "#e2d5f6",
    Sculli: "#fff3cd",
  };

  const sortLessonTimes = (times) => {
    return [...times].sort((a, b) => {
      const parse = (value) => {
        const [h, m] = String(value).split(":").map(Number);
        return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m);
      };
      return parse(a) - parse(b);
    });
  };

  useEffect(() => {
    const fetchWeekNumbers = async () => {
      const { data, error } = await supabase
        .from("week_number")
        .select("id, classWeek, className, lesson_day, lesson_time")
        .order("id", { ascending: true });
      if (error) {
        setFetchError(error.message || String(error));
      } else {
        setWeekNumberRows(
          (data || []).map((row) => ({
            ...row,
            baseWkNumber: row.classWeek,
            formular: row.className,
          }))
        );
      }
      setLoading(false);
    };

    fetchWeekNumbers();
  }, []);

  return (
    <div style={{ fontFamily: "sans-serif", padding: 12 }}>
      <h2 style={{ margin: 0 }}>My classes week</h2>
      <p style={{ color: "gray",fontSize: 10, marginTop: 6 }}>
        Current wk # {weekNumber}
      </p>

      <div style={{ marginTop: 16 }}>
        {loading ? (
          <p>Loading week numbers...</p>
        ) : fetchError ? (
          <p style={{ color: "crimson" }}>{fetchError}</p>
        ) : weekNumberRows.length === 0 ? (
          <p>No entries found in the weekNumber table.</p>
        ) : (
          <div>
            {sortedLessonDays.map((lessonDay) => {
              const timeGroups = groupedRowsByLessonDay[lessonDay] || {};
              const sortedTimes = sortLessonTimes(Object.keys(timeGroups).filter(Boolean));

              return (
                <div key={lessonDay} style={{ marginBottom: 24 }}>
                  <table style={{ borderCollapse: "collapse", width: "fit", border: "3px solid #bbb7b7" }}>
                    <thead>
                      <tr>
                        {/* <th style={{ textAlign: "center", padding: "6px 8px", border: "3px solid #ddd" }}>lesson_day</th> */}
                        <th colSpan={sortedTimes.length} style={{ textAlign: "center", padding: "6px 8px", border: "3px solid #ddd" }}>{lessonDay}</th>
                      </tr>
                      <tr>
                        {/* <th style={{ textAlign: "center", padding: "6px 8px", border: "3px solid #ddd" }}>lesson_time</th> */}
                        {sortedTimes.map((time) => (
                          <th key={time} style={{ textAlign: "center", padding: "6px 8px", border: "3px solid #ddd" }}>{time}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                     
                      <tr>
                        {/* <td style={{ padding: "8px", border: "3px solid #ddd", fontWeight: "bold" }}>className</td> */}
                        {sortedTimes.map((time) => {
                          const bgColor = timeGroups[time]?.[0]?.className ? classColors[timeGroups[time][0].className] : undefined;
                          return (
                            <td key={time} style={{ padding: "8px", border: "3px solid #ddd", backgroundColor: bgColor }}>
                              {timeGroups[time]?.map((row) => row.className).join(", ") || "—"}
                            </td>
                          );
                        })}
                      </tr>
                      <tr>
                        {/* computed: current week number + classWeek */}
                        {sortedTimes.map((time) => {
                          const bgColor = timeGroups[time]?.[0]?.className ? classColors[timeGroups[time][0].className] : undefined;
                          return (
                            <td key={time} style={{ textAlign: "center",padding: "8px", border: "3px solid #ddd", backgroundColor: bgColor }}>
                              {timeGroups[time]?.map((row) => {
                                const classWeek = Number(row.classWeek ?? row.baseWkNumber ?? 0);
                                return Number(weekNumber) + classWeek;
                              }).join(", ") || "—"}
                            </td>
                          );
                        })}
                      </tr>
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
        )}
      </div>


    </div>
  );
}
