/* Scheduler engine: Distributes hours and computes heatmap intensities. */
const Scheduler = (() => {
  const SESSION_HOURS = 4; // 4 hour blocks (with arbitrary 45 min break included)
  const DAYS = [1, 2, 3, 4, 5, 6, 0]; // Monday to Sunday (Date.getDay() format)

  function generateWeeklySchedule(semester) {
    if (!semester) return {};
    const schedule = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    const dayLoads = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    
    // Convert subjects into required sessions
    const subjectList = Object.values(semester.subjects || {});
    // Sort by heaviest load first
    subjectList.sort((a, b) => b.hoursPerWeek - a.hoursPerWeek);

    for (const sub of subjectList) {
      if (!sub.hoursPerWeek) continue;
      const totalSessions = Math.ceil(sub.hoursPerWeek / SESSION_HOURS);
      for (let i = 0; i < totalSessions; i++) {
        // Find day with minimum load
        let minDay = DAYS[0];
        let minLoad = Infinity;
        for (const day of DAYS) {
          if (dayLoads[day] < minLoad) {
            minLoad = dayLoads[day];
            minDay = day;
          }
        }
        // Assign subject ID
        schedule[minDay].push(sub.id);
        dayLoads[minDay] += SESSION_HOURS;
      }
    }
    return schedule;
  }

  function getTodaySubjects(semester) {
    if (!semester) return [];
    // If there is no custom weeklySchedule saved yet, generate a temporary automatic one
    const weeklySchedule = semester.weeklySchedule && Object.keys(semester.weeklySchedule).length 
                            ? semester.weeklySchedule 
                            : generateWeeklySchedule(semester);
    
    const todayNum = new Date().getDay();
    const todayIds = weeklySchedule[todayNum] || [];
    return todayIds.map(id => semester.subjects[id]).filter(Boolean);
  }

  function getHeatmapData(semester) {
    if (!semester) return {};
    const heat = {}; // 'YYYY-MM-DD': count
    
    // Process Check-ins
    (semester.checkIns || []).forEach(ci => {
       const dateStr = ci.date ? ci.date.slice(0, 10) : String(ci).slice(0, 10);
       heat[dateStr] = (heat[dateStr] || 0) + 1;
    });

    // Process Study Logs
    Object.values(semester.subjects || {}).forEach(sub => {
      Object.values(sub.chapters || {}).forEach(ch => {
        (ch.studyLog || []).forEach(log => {
          if (log && log.date) {
            const dateStr = log.date.slice(0, 10);
            heat[dateStr] = (heat[dateStr] || 0) + 1; // Activity weight
          }
        });
      });
    });

    return heat;
  }

  return { generateWeeklySchedule, getTodaySubjects, getHeatmapData, SESSION_HOURS };
})();
