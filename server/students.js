// Public, fictional fixtures. A real college must supply its own identity provider.
const profiles = [
  [
    "CG101",
    "Aarav Rao",
    "CSE",
    "A",
    4850,
    [8.8, 9.1, 9.3, 9.2],
    [87, 91, 85, 94, 88],
    [38, 35, 39, 37, 36],
  ],
  [
    "CG102",
    "Diya Nair",
    "ECE",
    "B",
    0,
    [9.2, 9.4, 9.1, 9.5],
    [96, 89, 92, 87, 94],
    [40, 39, 37, 38, 39],
  ],
  [
    "CG103",
    "Kabir Shah",
    "IT",
    "A",
    12000,
    [7.8, 8.2, 8.5, 8.7],
    [81, 85, 76, 83, 79],
    [29, 36, 32, 35, 31],
  ],
  [
    "CG104",
    "Meera Das",
    "EEE",
    "B",
    2500,
    [8.2, 8.4, 8.1, 8.9],
    [82, 87, 91, 80, 84],
    [35, 36, 34, 36, 38],
  ],
  [
    "CG105",
    "Ishaan Roy",
    "MECH",
    "A",
    0,
    [7.9, 8.1, 8.4, 8.8],
    [83, 86, 79, 81, 89],
    [34, 32, 36, 31, 37],
  ],
];
const subjects = {
  CSE: [
    "Algorithms",
    "Operating Systems",
    "Computer Networks",
    "Database Systems",
    "Software Engineering",
  ],
  ECE: [
    "Digital Communication",
    "Control Systems",
    "Antennas",
    "Microcontrollers",
    "Digital Signal Processing",
  ],
  IT: [
    "Web Technologies",
    "Cloud Computing",
    "Database Systems",
    "Computer Networks",
    "Data Analytics",
  ],
  EEE: [
    "Power Systems",
    "Electrical Machines",
    "Control Systems",
    "Power Electronics",
    "Measurements",
  ],
  MECH: [
    "Thermodynamics",
    "Machine Design",
    "Fluid Mechanics",
    "Manufacturing",
    "Heat Transfer",
  ],
};
export const accounts = profiles.map(([id, name, branch]) => ({
  id,
  name,
  branch,
}));
export function student(id) {
  const row = profiles.find((p) => p[0] === id);
  if (!row) return null;
  const [, name, branch, section, balance, history, marks, counts] = row;
  const courses = subjects[branch].map((title, i) => ({
    title,
    marks: marks[i],
    attended: counts[i],
    held: 40,
    room: branch + " " + (201 + i),
  }));
  const timetable = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
  ].map((day, i) => ({
    day,
    slots: ["09:00", "10:00", "11:15", "13:30"].map((time, j) => ({
      time,
      ...courses[(i + j) % 5],
    })),
  }));
  return {
    id,
    name,
    branch,
    section,
    balance,
    history,
    courses,
    timetable,
    semester: 5,
    tuition: 65000,
    cgpa: (history.reduce((a, b) => a + b, 0) / history.length).toFixed(2),
    attendance: (counts.reduce((a, b) => a + b, 0) / 2).toFixed(1),
    advisor: ["Dr. Bose", "Dr. Sen", "Dr. Ali", "Dr. Iyer", "Dr. Roy"][
      profiles.indexOf(row)
    ],
  };
}
