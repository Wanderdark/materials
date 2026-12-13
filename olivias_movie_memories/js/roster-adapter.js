(() => {
window.LeagueListening = window.LeagueListening || {};

function todayKey() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function effectiveScore(student) {
  return (Number(student?.points) || 0) + Math.max(0, Math.floor(Number(student?.stars) || 0)) * 10;
}

function getClassrooms() {
  return window.TeacherControl?.getClassrooms?.() || [];
}

function getStudentVideoSpeed(classroomId, studentId) {
  const classroom = getClassrooms().find(room => room.id === classroomId);
  const roster = (classroom?.roster || []).filter(student => String(student?.name || "").trim());
  const student = studentId && roster.find(student => student.id === studentId);
  if (!student) return 100;
  const score = effectiveScore(student);
  const rank = 1 + roster.filter(other => effectiveScore(other) > score).length;
  const topCut = Math.max(1, Math.floor(roster.length * .2));
  const middleCut = Math.max(topCut, Math.floor(roster.length * .7));
  return rank <= topCut ? 100 : rank <= middleCut ? 93 : 85;
}

function getLockedClassroom() {
  if (!window.TeacherControl?.isActiveClassroomLocked?.()) return null;
  const activeClassroomId = window.TeacherControl?.getActiveClassroomId?.();
  return getClassrooms().find((classroom) => classroom.id === activeClassroomId) || null;
}

function setActiveClassroom(classroomId) {
  return window.TeacherControl?.setActiveClassroom?.(classroomId) || false;
}

function getPresentStudents(classroom) {
  const absentIds = classroom?.attendanceDate === todayKey() ? new Set(classroom.absentStudentIds || []) : new Set();
  return (classroom?.roster || []).filter((student) => String(student?.name || "").trim() && !absentIds.has(student.id));
}

function resolveRosterAvatarPath(path = "") {
  const value = String(path || "");
  return /^images\/avatars\//i.test(value) ? `../func_presenter/${value}` : value;
}

function getStudentLevel(student) {
  return Math.max(1, Number(window.TeacherControl?.getStudentLevel?.(student)) || 1);
}

function distributeBalanced(classroom, groupCount) {
  const students = getPresentStudents(classroom).map((student) => ({ id: student.id || "", name: student.name.trim(), avatarPath: window.TeacherControl?.getStudentAvatarPath?.(student) || resolveRosterAvatarPath(student.avatarPath), level: getStudentLevel(student), hudScore: effectiveScore(student), score: effectiveScore(student) }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "tr", { sensitivity: "base" }));
  return window.TeamBalance.distribute(students, groupCount);
}

function getRosterPointAwards(groups, ratio) {
  if (window.__oliviasMovieMemoriesFriendMode) return [];
  const allStudents = (groups || []).flatMap((group) => group.students || []);
  const winningScore = Math.max(...(groups || []).map((group) => Number(group.score) || 0));
  const overallTopScore = Math.max(...allStudents.map((student) => Number(student.score) || 0));
  const awards = (groups || []).flatMap((group) => {
    const students = group.students || [];
    const teamBonus = (Number(group.score) || 0) === winningScore ? 2 : 1;
    const groupTopScore = Math.max(...students.map((student) => Number(student.score) || 0));
    return students.map((student) => ({
      name: student.name,
      studentId: student.id || undefined,
      points: Math.floor((Number(student.score) || 0) / ratio.gamePoints) * ratio.rosterPoints + teamBonus +
        ((Number(student.score) || 0) === groupTopScore ? 2 : 0) +
        ((Number(student.score) || 0) === overallTopScore ? 2 : 0)
    }));
  });
  return awards;
}

function transferRosterPoints(groups, classroomId, ratio) {
  if (window.__oliviasMovieMemoriesFriendMode) return { awarded: [], missing: [] };
  const awards = getRosterPointAwards(groups, ratio);
  return window.TeacherControl?.awardFinalPoints?.(awards, classroomId) || { awarded: [], missing: [] };
}

Object.assign(window.LeagueListening, { distributeBalanced, getClassrooms, getStudentVideoSpeed, getLockedClassroom, getPresentStudents, setActiveClassroom, getRosterPointAwards, transferRosterPoints });
})();
