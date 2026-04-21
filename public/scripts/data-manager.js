/* localStorage CRUD wrapper. Single source of truth for persisted state. 
   Now supports V2 Multi-Tenant Profile Isolation. */
const DataManager = (() => {
  const KEY_V1 = 'gradflow_state_v1';
  const KEY_V2 = 'gradflow_state_v2';

  const defaultProfileState = (id, name) => ({
    id,
    name,
    userSettings: {
      apiKey: '',
      theme: 'dark',
      checkInFrequency: 2,
      maxModulesPerDay: 3,
    },
    semesters: {},
    currentSemesterId: null,
  });

  const defaultGlobalState = () => ({
    auth: { email: null, isLoggedIn: false },
    activeProfileId: null,
    profiles: {},
  });

  let globalState = load();

  function load() {
    try {
      const v2raw = localStorage.getItem(KEY_V2);
      if (v2raw) {
        return { ...defaultGlobalState(), ...JSON.parse(v2raw) };
      }
      
      // Auto-Migration from V1
      const v1raw = localStorage.getItem(KEY_V1);
      if (v1raw) {
        const legacy = JSON.parse(v1raw);
        const defId = Utils.uid('prof');
        const migratedGlobal = defaultGlobalState();
        migratedGlobal.activeProfileId = defId;
        const mappedProfile = defaultProfileState(defId, 'Default User');
        mappedProfile.userSettings = legacy.userSettings || mappedProfile.userSettings;
        mappedProfile.semesters = legacy.semesters || {};
        mappedProfile.currentSemesterId = legacy.currentSemesterId || null;
        migratedGlobal.profiles[defId] = mappedProfile;
        
        localStorage.setItem(KEY_V2, JSON.stringify(migratedGlobal));
        return migratedGlobal;
      }
      
      return defaultGlobalState();
    } catch {
      return defaultGlobalState();
    }
  }

  let sbUser = null;

  async function initSupabase() {
    if (!window.sbClient || !window.sbClient.auth) {
      console.warn("Supabase client not initialized or missing Auth module, running in legacy local mode.");
      globalState.auth = { email: null, isLoggedIn: false };
      return;
    }
    try {
      const { data: { session } } = await window.sbClient.auth.getSession();
      sbUser = session?.user || null;
      if (sbUser) {
        globalState.auth = { email: sbUser.email, isLoggedIn: true };
        await fetchCloudState();
      } else {
        globalState.auth = { email: null, isLoggedIn: false };
      }
    } catch (e) {
      console.error("Session fetch failed:", e);
      globalState.auth = { email: null, isLoggedIn: false };
    }
  }

  async function fetchCloudState() {
    if (!sbUser || !window.sbClient) return;
    try {
      const { data, error } = await window.sbClient.from('user_data').select('state').eq('id', sbUser.id).single();
      if (!error && data?.state) {
        globalState = { ...defaultGlobalState(), ...data.state, auth: globalState.auth };
        // Save locally as backup cache
        localStorage.setItem(KEY_V2, JSON.stringify(globalState));
      }
    } catch (e) {
      console.error("Cloud state sync failed:", e);
    }
  }

  async function pushCloudState() {
    if (!sbUser || !window.sbClient) return;
    const { auth, ...payload } = globalState; // don't sync local auth state upward
    await window.sbClient.from('user_data').upsert({ id: sbUser.id, state: payload });
  }

  function save() {
    localStorage.setItem(KEY_V2, JSON.stringify(globalState));
    if (globalState.auth.isLoggedIn) pushCloudState().catch(e => console.error("Sync failed:", e));
  }

  function getGlobalState() { return globalState; }

  function profile() {
    return globalState.activeProfileId ? globalState.profiles[globalState.activeProfileId] : null;
  }

  function getActiveProfileId() {
    return globalState.activeProfileId;
  }

  function getProfiles() {
    return Object.values(globalState.profiles);
  }

  function getAuth() {
    return globalState.auth || { email: null, isLoggedIn: false };
  }

  async function loginSupabase(email, password, isSignup) {
    if (!window.sbClient) {
      throw new Error("Supabase CDN script was blocked. Please disable Adblockers (like Brave Shields) or hard-refresh.");
    }
    if (!window.sbClient.auth) {
      throw new Error("Supabase loaded, but Auth is missing. The anon key might still be cached. Please restart vercel dev.");
    }
    if (isSignup) {
      const { data, error } = await window.sbClient.auth.signUp({ email, password });
      if (error) throw error;
      if (data.session) sbUser = data.session.user;
      else throw new Error("Please check your email to verify your account.");
    } else {
      const { data, error } = await window.sbClient.auth.signInWithPassword({ email, password });
      if (error) throw error;
      sbUser = data.session.user;
    }
    globalState.auth = { email: sbUser.email, isLoggedIn: true };
    await fetchCloudState();
    save();
  }

  async function logoutAuth() {
    if (window.sbClient && window.sbClient.auth) {
      await window.sbClient.auth.signOut();
    }
    sbUser = null;
    globalState = defaultGlobalState();
    localStorage.removeItem(KEY_V2);
  }

  /* ===== SUPABASE STORAGE ===== */
  async function uploadFile(file, pathPrefix) {
    if (!sbUser || !window.sbClient) throw new Error("Must be logged in to sync files.");
    const ext = file.name.split('.').pop() || 'tmp';
    const filePath = `${sbUser.id}/${pathPrefix}_${Date.now()}.${ext}`;
    
    const { error } = await window.sbClient.storage.from('gradflow-files').upload(filePath, file);
    if (error) throw new Error("File upload failed. Ensure 'gradflow-files' bucket exists and is public.");
    
    const { data } = window.sbClient.storage.from('gradflow-files').getPublicUrl(filePath);
    return data.publicUrl;
  }

  function createProfile(name) {
    const id = Utils.uid('prof');
    globalState.profiles[id] = defaultProfileState(id, name);
    save();
    return globalState.profiles[id];
  }

  function setActiveProfile(id) {
    if (globalState.profiles[id]) {
      globalState.activeProfileId = id;
      save();
      return true;
    }
    return false;
  }

  function logoutProfile() {
    globalState.activeProfileId = null;
    save();
  }

  // --- Profile Scoped Helpers ---
  
  function getState() { return profile(); }
  function getSettings() { return profile()?.userSettings || defaultProfileState('','').userSettings; }

  function updateSettings(patch) {
    const p = profile();
    if (p) {
      p.userSettings = { ...p.userSettings, ...patch };
      save();
    }
  }

  function getCurrentSemester() {
    const p = profile();
    if (!p || !p.currentSemesterId) return null;
    return p.semesters[p.currentSemesterId] || null;
  }

  function listSemesters() {
    const p = profile();
    return p ? Object.values(p.semesters) : [];
  }

  function createSemester({ name, startDate, endDate }) {
    const p = profile();
    if (!p) return null;
    const id = Utils.uid('sem');
    const sem = {
      id, name, startDate, endDate,
      subjects: {}, checkIns: [], streak: 0, lastCheckInDate: null,
    };
    p.semesters[id] = sem;
    p.currentSemesterId = id;
    save();
    return sem;
  }

  function setCurrentSemester(id) {
    const p = profile();
    if (p && p.semesters[id]) {
      p.currentSemesterId = id;
      save();
    }
  }

  function addSubject(semesterId, subjectInput) {
    const p = profile();
    if (!p) return null;
    const sem = p.semesters[semesterId];
    if (!sem) return null;
    const idx = Object.keys(sem.subjects).length;
    const id = Utils.uid('sub');
    const subject = {
      id,
      name: subjectInput.name,
      code: subjectInput.code || '',
      color: subjectInput.color || Utils.colorForIndex(idx),
      hoursPerWeek: subjectInput.hoursPerWeek ?? 6,
      milestones: subjectInput.milestones || [],
      chapters: {},
      chatHistory: [],
      files: [],
    };
    (subjectInput.chapters || []).forEach((ch, i) => {
      const cid = Utils.uid('ch');
      subject.chapters[cid] = {
        id: cid,
        number: ch.number || String(i + 1),
        name: ch.name,
        estimatedHours: ch.estimatedHours ?? 4,
        prerequisites: ch.prerequisites || [],
        topics: ch.topics || [],
        priority: ch.priority || 'medium',
        subChapters: {},
      };
    });
    sem.subjects[id] = subject;
    save();
    return subject;
  }

  function updateSubChapterStatus(semesterId, subjectId, chapterId, subChapterId, status) {
    const p = profile();
    if (!p) return;
    const sem = p.semesters[semesterId];
    if (!sem || !sem.subjects[subjectId]) return;
    const ch = sem.subjects[subjectId].chapters[chapterId];
    if (!ch || !ch.subChapters[subChapterId]) return;
    
    const subCh = ch.subChapters[subChapterId];
    subCh.status = status;
    
    const ts = new Date().toISOString();
    if (status === 'studied' && !subCh.firstStudyDate) subCh.firstStudyDate = ts.slice(0, 10);
    if (status === 'revised' && !subCh.revision1Date) subCh.revision1Date = ts.slice(0, 10);
    subCh.studyLog.push({ date: ts, action: status });
    save();
  }

  function addSubChapter(semesterId, subjectId, chapterId, input) {
    const p = profile();
    if (!p) return null;
    const sem = p.semesters[semesterId];
    if (!sem || !sem.subjects[subjectId] || !sem.subjects[subjectId].chapters[chapterId]) return null;
    const cid = Utils.uid('subch');
    const ch = sem.subjects[subjectId].chapters[chapterId];
    const sub = {
      id: cid,
      name: input.name,
      status: 'not_started',
      firstStudyDate: null,
      revision1Date: null,
      revision2Date: null,
      studyLog: [],
    };
    ch.subChapters[cid] = sub;
    save();
    return sub;
  }

  function addChatMessage(semesterId, subjectId, role, text, image = null) {
    const p = profile();
    if (!p) return;
    const sem = p.semesters[semesterId];
    if (sem && sem.subjects[subjectId]) {
      if (!sem.subjects[subjectId].chatHistory) sem.subjects[subjectId].chatHistory = [];
      const msg = { role, text, date: new Date().toISOString() };
      if (image) msg.image = image;
      sem.subjects[subjectId].chatHistory.push(msg);
      save();
    }
  }

  function deleteSemester(id) {
    const p = profile();
    if (!p) return;
    delete p.semesters[id];
    if (p.currentSemesterId === id) {
      p.currentSemesterId = Object.keys(p.semesters)[0] || null;
    }
    save();
  }

  function removeChapter(semesterId, subjectId, chapterId) {
    const p = profile();
    if (!p) return;
    const sem = p.semesters[semesterId];
    if (sem && sem.subjects[subjectId] && sem.subjects[subjectId].chapters[chapterId]) {
      delete sem.subjects[subjectId].chapters[chapterId];
      save();
    }
  }

  function removeSubChapter(semesterId, subjectId, chapterId, subChapterId) {
    const p = profile();
    if (!p) return;
    const sem = p.semesters[semesterId];
    if (sem && sem.subjects[subjectId] && sem.subjects[subjectId].chapters[chapterId] && sem.subjects[subjectId].chapters[chapterId].subChapters[subChapterId]) {
      delete sem.subjects[subjectId].chapters[chapterId].subChapters[subChapterId];
      save();
    }
  }

  function addSubjectFile(semesterId, subjectId, fileObj) {
    const p = profile();
    if (!p) return;
    const sem = p.semesters[semesterId];
    if (sem && sem.subjects[subjectId]) {
      if (!sem.subjects[subjectId].files) sem.subjects[subjectId].files = [];
      sem.subjects[subjectId].files.unshift(fileObj);
      save();
    }
  }

  function removeSubjectFile(semesterId, subjectId, fileUrl) {
    const p = profile();
    if (!p) return;
    const sem = p.semesters[semesterId];
    if (sem && sem.subjects[subjectId] && sem.subjects[subjectId].files) {
      sem.subjects[subjectId].files = sem.subjects[subjectId].files.filter(f => f.url !== fileUrl);
      save();
    }
  }

  function semesterStats(sem) {
    if (!sem) return { totalChapters: 0, mastered: 0, pct: 0, hoursRemaining: 0 };
    let total = 0, mastered = 0, hoursRemaining = 0;
    Object.values(sem.subjects).forEach((s) => {
      Object.values(s.chapters).forEach((c) => {
        hoursRemaining += Number(c.estimatedHours) || 0;
        const subs = Object.values(c.subChapters || {});
        subs.forEach(sc => {
          total++;
          if (sc.status === 'mastered') mastered++;
        });
      });
    });
    const pct = total ? Math.round((mastered / total) * 100) : 0;
    return { totalChapters: total, mastered, pct, hoursRemaining };
  }

  function subjectStats(subject) {
    let total = 0, mastered = 0;
    Object.values(subject.chapters).forEach((c) => {
      const subs = Object.values(c.subChapters || {});
      subs.forEach(sc => {
        total++;
        if (sc.status === 'mastered') mastered++;
      });
    });
    const pct = total ? Math.round((mastered / total) * 100) : 0;
    return { total, mastered, pct };
  }

  return {
    initSupabase, getAuth, loginSupabase, logoutAuth, uploadFile,
    getGlobalState, getProfiles, createProfile, setActiveProfile, logoutProfile, getActiveProfileId,
    getState, getSettings, updateSettings,
    getCurrentSemester, listSemesters, createSemester, setCurrentSemester,
    addSubject, updateSubChapterStatus, addSubChapter, deleteSemester, removeChapter, removeSubChapter, addChatMessage, addSubjectFile, removeSubjectFile,
    semesterStats, subjectStats,
  };
})();
