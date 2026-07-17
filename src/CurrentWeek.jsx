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
        .from("weekNumber")
        .select("id,baseWkNumber,formular,lesson_day,lesson_time")
        .order("id", { ascending: true });
      if (error) {
        setFetchError(error.message || String(error));
      } else {
        setWeekNumberRows(data || []);
      }
      setLoading(false);
    };

    fetchWeekNumbers();
  }, []);

  return (
    <div style={{ fontFamily: "sans-serif", padding: 12 }}>
      <h2 style={{ margin: 0 }}>Current Week Number</h2>
      <p style={{ fontSize: 24, marginTop: 8 }}>
        Week <strong>{weekNumber}</strong>
      </p>

      <div style={{ marginTop: 16 }}>
        <h3 style={{ margin: "0 0 8px", fontSize: 16 }}>Supabase weekNumber table</h3>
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
                  <table style={{ borderCollapse: "collapse", width: "100%", border: "1px solid #ddd" }}>
                    <thead>
                      <tr>
                        <th style={{ textAlign: "left", padding: "6px 8px", border: "1px solid #ddd" }}>lesson_day</th>
                        <th colSpan={sortedTimes.length} style={{ textAlign: "left", padding: "6px 8px", border: "1px solid #ddd" }}>{lessonDay}</th>
                      </tr>
                      <tr>
                        <th style={{ textAlign: "left", padding: "6px 8px", border: "1px solid #ddd" }}>lesson_time</th>
                        {sortedTimes.map((time) => (
                          <th key={time} style={{ textAlign: "left", padding: "6px 8px", border: "1px solid #ddd" }}>{time}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td style={{ padding: "8px", border: "1px solid #ddd", fontWeight: "bold" }}>baseWkNumber</td>
                        {sortedTimes.map((time) => (
                          <td key={time} style={{ padding: "8px", border: "1px solid #ddd" }}>
                            {timeGroups[time]?.map((row) => row.baseWkNumber).join(", ") || "—"}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td style={{ padding: "8px", border: "1px solid #ddd", fontWeight: "bold" }}>formular</td>
                        {sortedTimes.map((time) => (
                          <td key={time} style={{ padding: "8px", border: "1px solid #ddd" }}>
                            {timeGroups[time]?.map((row) => row.formular).join(", ") || "—"}
                          </td>
                        ))}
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
