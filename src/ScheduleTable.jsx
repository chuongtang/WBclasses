import React from "react";

const scheduleData = {
  Saturday: {
    times: ["10am", "10:30am", "11:00", "11:30", "12:00", "12:30"],
    values: [27, 20, 30, 30, "20??", 22],
  },
  Wednesday: {
    times: ["10am", "10:30am", "11:00", "11:30"],
    values: [30, 10, 23, 28],
  },
  Monday: {
    times: ["10am", "10:30am", "11:00", "11:30"],
    values: [4, 5, 11, 1],
  },
};

export default function ScheduleTable() {
  return (
    <div style={{ padding: "20px", fontFamily: "Arial" }}>
      {/* Saturday Section */}
      <table style={tableStyle}>
        <thead>
          <tr>
            <th colSpan={scheduleData.Saturday.times.length} style={headerStyle}>
              Saturday
            </th>
          </tr>
          <tr>
            {scheduleData.Saturday.times.map((time, i) => (
              <th key={i} style={cellStyle}>
                {time}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {scheduleData.Saturday.values.map((val, i) => (
              <td key={i} style={cellStyle}>
                {val}
              </td>
            ))}
          </tr>
        </tbody>
      </table>

      <div style={{ height: "20px" }} />

      {/* Wednesday Section */}
      <table style={tableStyle}>
        <thead>
          <tr>
            <th colSpan={scheduleData.Wednesday.times.length} style={headerStyle}>
              Wednesday
            </th>
          </tr>
          <tr>
            {scheduleData.Wednesday.times.map((time, i) => (
              <th key={i} style={cellStyle}>
                {time}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {scheduleData.Wednesday.values.map((val, i) => (
              <td key={i} style={cellStyle}>
                {val}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
  <div style={{ height: "20px" }} />
       {/* Monday Section */}
      <table style={tableStyle}>
        <thead>
          <tr>
            <th colSpan={scheduleData.Monday.times.length} style={headerStyle}>
              Monday
            </th>
          </tr>
          <tr>
            {scheduleData.Monday.times.map((time, i) => (
              <th key={i} style={cellStyle}>
                {time}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {scheduleData.Monday.values.map((val, i) => (
              <td key={i} style={cellStyle}>
                {val}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

// Simple inline styles
const tableStyle = {
  borderCollapse: "collapse",
  width: "100%",
  maxWidth: "700px",
};

const headerStyle = {
  backgroundColor: "#c8f7c5",
  textAlign: "center",
  fontSize: "18px",
  padding: "10px",
  border: "1px solid #000",
};

const cellStyle = {
  border: "1px solid #000",
  padding: "8px",
  textAlign: "center",
};