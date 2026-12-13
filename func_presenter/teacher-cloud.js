/* Optional Supabase backup for teacher classrooms and rosters. */
(() => {
  const PROJECT_URL = "https://ademrnbtycxwqriwsvli.supabase.co";
  const PUBLISHABLE_KEY = "sb_publishable_vuYNoA2VxzgqikNIJG5niA_mYwJUA3K";
  const SESSION_KEY = "fpTeacherSupabaseSessionV1";
  const CLASSROOM_KEY = "fpTeacherSupabaseClassroomIdV1";
  const POINTS_DIRTY_KEY = "fpTeacherSupabasePointsDirtyV1";
  const EXPLICIT_CHANGE_KEY = "fpTeacherSupabaseExplicitChangeV1";
  const PROFILE_TABLE = "teacher_profiles";
  const POINT_SYNC_DELAY = 120000;
  const PASSWORD_RESET_FLAG = "password-reset";
  const PASSWORD_RESET_URL = "https://adilhoca.com/func_presenter/index.html?mode=teacher&password-reset=1";
  const MIN_PIN_LENGTH = 6;
  let session = null;
  let sessionVersion = 0;
  let cloudAvailable = false;
  let restoringSession = null;
  let reconnectTimer = 0;
  let reconnectAttempts = 0;
  let hooks = null;
  let syncTimer = 0;
  let pointSyncTimer = 0;
  let syncing = false;
  let syncQueued = false;
  let knownStudentIds = new Set();
  let knownClassroomIds = new Set();

  const jsonHeaders = (token = "") => ({
    apikey: PUBLISHABLE_KEY,
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  });
  const read = (key) => { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; } };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const clear = (key) => localStorage.removeItem(key);
  const notify = () => hooks?.onStatusChange?.(getAccount());

  function requireNumericPin(password) {
    if (!new RegExp(`^\\d{${MIN_PIN_LENGTH},}$`).test(String(password || ""))) {
      throw new Error(`PIN must contain at least ${MIN_PIN_LENGTH} digits.`);
    }
  }

  function clearCloudSession() {
    sessionVersion += 1;
    cloudAvailable = false;
    clearTimeout(reconnectTimer);
    clearTimeout(syncTimer);
    reconnectTimer = 0;
    reconnectAttempts = 0;
    session = null;
    clearTimeout(pointSyncTimer);
    knownStudentIds = new Set();
    knownClassroomIds = new Set();
    clear(SESSION_KEY);
    clear(CLASSROOM_KEY);
    clear(POINTS_DIRTY_KEY);
  }

  async function responseJson(response) {
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = payload?.msg || payload?.message || payload?.error_description || payload?.error || "Cloud request failed.";
      const details = [message, payload?.details, payload?.hint, payload?.code].filter(Boolean).join(" ");
      const missingUser = /classrooms_owner_id_fkey|User from sub claim in JWT does not exist|JWT.*user/i.test(details);
      if (missingUser) {
        clearCloudSession();
        notify();
        throw new Error("User doesn't exist. Please sign in again.");
      }
      const error = new Error(message);
      error.status = response.status;
      throw error;
    }
    return payload;
  }

  async function auth(path, body, token = "") {
    const response = await fetch(`${PROJECT_URL}/auth/v1/${path}`, {
      method: "POST",
      headers: jsonHeaders(token),
      body: JSON.stringify(body || {})
    });
    return responseJson(response);
  }

  async function refreshSession() {
    if (!session?.refresh_token) return null;
    const version = sessionVersion;
    const payload = await auth("token?grant_type=refresh_token", { refresh_token: session.refresh_token });
    if (version !== sessionVersion) throw new Error("Cloud session changed.");
    session = { ...payload, expires_at: Math.floor(Date.now() / 1000) + (payload.expires_in || 3600) };
    write(SESSION_KEY, session);
    return session;
  }

  async function activeToken() {
    if (!session?.access_token) throw new Error("Please sign in first.");
    if (session.expires_at && session.expires_at - Math.floor(Date.now() / 1000) < 60) await refreshSession();
    return session.access_token;
  }

  async function rest(path, options = {}) {
    const token = await activeToken();
    const response = await fetch(`${PROJECT_URL}/rest/v1/${path}`, {
      ...options,
      headers: { ...jsonHeaders(token), ...(options.headers || {}) }
    });
    return responseJson(response);
  }

  async function readTeacherProfile() {
    const userId = session?.user?.id;
    if (!userId) throw new Error("Your session is missing a user.");
    const rows = await rest(`${PROFILE_TABLE}?select=id,email,display_name,approved&id=eq.${encodeURIComponent(userId)}&limit=1`);
    return Array.isArray(rows) ? rows[0] || null : null;
  }

  async function createPendingProfile(displayName = "") {
    const user = session?.user || {};
    if (!user.id) throw new Error("Your session is missing a user.");
    await rest(`${PROFILE_TABLE}?on_conflict=id`, {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({
        id: user.id,
        email: user.email || "",
        display_name: displayName || user.user_metadata?.display_name || "",
        approved: false
      })
    });
  }

  async function requireApprovedTeacher() {
    let profile = await readTeacherProfile();
    if (!profile) {
      await createPendingProfile();
      profile = await readTeacherProfile();
    }
    if (!profile?.approved) {
      clearCloudSession();
      notify();
      throw new Error("Your teacher account is waiting for approval.");
    }
    return profile;
  }

  function localClassrooms(state) {
    if (Array.isArray(state?.classrooms) && state.classrooms.length) return state.classrooms;
    if (Array.isArray(state?.roster)) {
      return [{ id: localStorage.getItem(CLASSROOM_KEY) || crypto.randomUUID(), name: "My Classroom", roster: state.roster }];
    }
    return [];
  }

  function cloudStudent(student, index, classroomId) {
    return {
      id: student.id,
      classroom_id: classroomId,
      name: student.name,
      points: Number(student.points) || 0,
      stars: Math.max(0, Math.floor(Number(student.stars) || 0)),
      avatar_id: student.avatarPath || null,
      gender: student.gender === "M" || student.gender === "F" ? student.gender : null,
      sort_order: index
    };
  }

  function localStudent(student) {
    return {
      id: student.id,
      name: student.name,
      points: Number(student.points) || 0,
      stars: Math.max(0, Math.floor(Number(student.stars) || 0)),
      avatarPath: student.avatar_id || "",
      gender: student.gender === "M" || student.gender === "F" ? student.gender : ""
    };
  }

  function rosterDeletionKey() {
    const userId = (session || read(SESSION_KEY))?.user?.id;
    return userId ? `fpTeacherSupabaseRosterDeletionsV1:${userId}` : "";
  }

  function recordRosterRemovals(classroomId, previousRoster, nextRoster) {
    const key = rosterDeletionKey();
    if (!key || !classroomId) return;
    const remaining = new Set(nextRoster.map(student => student.id));
    const removed = previousRoster.filter(student => student.id && !remaining.has(student.id));
    if (!removed.length) return;
    const pending = read(key) || {};
    const students = pending[classroomId] ||= {};
    removed.forEach(student => { students[student.id] = crypto.randomUUID(); });
    write(key, pending);
    markPointsDirty();
  }

  async function readCloudClassrooms() {
    const userId = session?.user?.id;
    const rooms = await rest(`classrooms?select=id,name&owner_id=eq.${encodeURIComponent(userId)}&order=name.asc`);
    const localById = new Map(localClassrooms(hooks?.getState?.()).map((classroom) => [classroom.id, classroom]));
    const classrooms = await Promise.all(rooms.map(async (room) => {
      const students = await rest(`classroom_students?select=id,name,points,stars,avatar_id,gender,sort_order&classroom_id=eq.${encodeURIComponent(room.id)}&order=sort_order.asc`);
      const local = localById.get(room.id);
      return {
        id: room.id,
        name: room.name,
        roster: students.map(localStudent),
        pointBank: Number(local?.pointBank) || 0,
        attendanceDate: local?.attendanceDate || "",
        absentStudentIds: Array.isArray(local?.absentStudentIds) ? local.absentStudentIds : []
      };
    }));
    knownClassroomIds = new Set(rooms.map((room) => room.id));
    knownStudentIds = new Set(classrooms.flatMap((classroom) => classroom.roster.map((student) => student.id)));
    return classrooms;
  }

  async function ensureClassroomsAndHydrate() {
    const version = sessionVersion;
    const userId = session?.user?.id;
    if (!userId) throw new Error("Your session is missing a user.");
    const localState = hooks?.getState?.() || {};
    // Point updates are stored locally immediately. Flush them before reading the
    // cloud snapshot so a closed tab cannot lose an unsent score update.
    if (read(POINTS_DIRTY_KEY) || Object.keys(read(rosterDeletionKey()) || {}).length) await pushState(localState);
    let classrooms = await readCloudClassrooms();
    if (version !== sessionVersion) return;
    const localRooms = localClassrooms(localState);
    const cloudHasStudents = classrooms.some((classroom) => classroom.roster.length);
    const localHasStudents = localRooms.some((classroom) => classroom.roster?.length);

    if (!classrooms.length) {
      await pushState(localState);
      classrooms = await readCloudClassrooms();
    } else if (!cloudHasStudents && localHasStudents) {
      const merged = localRooms.map((classroom, index) => index === 0
        ? { ...classroom, id: classrooms[0].id, name: classrooms[0].name }
        : classroom);
      hooks?.applyState?.({ classrooms: merged, activeClassroomId: merged[0]?.id || "" });
      await pushState(hooks?.getState?.());
      classrooms = await readCloudClassrooms();
    }

    if (version === sessionVersion && classrooms.length && !read(POINTS_DIRTY_KEY)) {
      const storedId = localStorage.getItem(CLASSROOM_KEY) || "";
      const activeClassroomId = classrooms.some((classroom) => classroom.id === storedId) ? storedId : classrooms[0].id;
      localStorage.setItem(CLASSROOM_KEY, activeClassroomId);
      hooks?.applyState?.({ classrooms, activeClassroomId });
    }
  }

  async function pushState(state) {
    if (!session?.access_token) return false;
    if (syncing) { syncQueued = true; return false; }
    syncing = true;
    const dirtyMarker = localStorage.getItem(POINTS_DIRTY_KEY);
    const explicitMarker = localStorage.getItem(EXPLICIT_CHANGE_KEY);
    const deletionKey = rosterDeletionKey();
    const deletions = read(deletionKey) || {};
    const markersChanged = () => localStorage.getItem(POINTS_DIRTY_KEY) !== dirtyMarker ||
      localStorage.getItem(EXPLICIT_CHANGE_KEY) !== explicitMarker;
    try {
      const userId = session.user.id;
      const allClassrooms = localClassrooms(state);
      const activeClassroomId = state?.activeClassroomId || allClassrooms[0]?.id || "";
      const classrooms = allClassrooms.filter((classroom) => classroom.id === activeClassroomId);
      if (!classrooms.length) return false;
      const activeClassroom = classrooms[0];
      for (const [roomId, students] of Object.entries(deletions)) {
        for (const studentId of Object.keys(students)) {
          const filter = `classroom_id=eq.${encodeURIComponent(roomId)}&id=eq.${encodeURIComponent(studentId)}`;
          await rest(`classroom_students?${filter}`, { method: "DELETE" });
          const remaining = await rest(`classroom_students?select=id&${filter}`);
          if (remaining.length) throw new Error("Student removal was not accepted by the cloud. Please check database delete permissions.");
        }
      }
      const cloudStudents = await rest(`classroom_students?select=id,name,points,stars,avatar_id,gender,sort_order&classroom_id=eq.${encodeURIComponent(activeClassroom.id)}&order=sort_order.asc`);
      if (markersChanged()) { syncQueued = true; return false; }
      const localTotal = (activeClassroom.roster || []).reduce((sum, student) => sum + (Number(student.points) || 0), 0);
      const cloudTotal = (Array.isArray(cloudStudents) ? cloudStudents : []).reduce((sum, student) => sum + (Number(student.points) || 0), 0);
      const explicitChange = read(EXPLICIT_CHANGE_KEY);
      if (cloudStudents.length && cloudTotal > localTotal && !explicitChange && !deletions[activeClassroom.id]) {
        const cloudClassroom = {
          ...activeClassroom,
          roster: cloudStudents.map(localStudent)
        };
        hooks?.applyState?.({
          classrooms: allClassrooms.map((classroom) => classroom.id === activeClassroom.id ? cloudClassroom : classroom),
          activeClassroomId
        });
        clear(POINTS_DIRTY_KEY);
        return true;
      }
      const classroomRows = classrooms.map((classroom) => ({ id: classroom.id, owner_id: userId, name: classroom.name || "My Classroom" }));
      await rest("classrooms?on_conflict=id", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify(classroomRows)
      });

      const studentRows = classrooms.flatMap((classroom) => (classroom.roster || []).filter(student => !deletions[classroom.id]?.[student.id]).map((student, index) => cloudStudent(student, index, classroom.id)));
      if (studentRows.length) {
        await rest("classroom_students?on_conflict=id", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify(studentRows)
        });
      }

      const pending = read(deletionKey) || {};
      for (const [roomId, students] of Object.entries(deletions)) {
        for (const [studentId, marker] of Object.entries(students)) {
          if (pending[roomId]?.[studentId] === marker) delete pending[roomId][studentId];
        }
        if (pending[roomId] && !Object.keys(pending[roomId]).length) delete pending[roomId];
      }
      if (deletionKey) {
        if (Object.keys(pending).length) write(deletionKey, pending);
        else clear(deletionKey);
      }
      knownStudentIds = new Set([...knownStudentIds, ...studentRows.map((student) => student.id)]);
      knownClassroomIds.add(classrooms[0].id);
      localStorage.setItem(CLASSROOM_KEY, classrooms[0].id);
      if (markersChanged()) syncQueued = true;
      else {
        clear(EXPLICIT_CHANGE_KEY);
        clear(POINTS_DIRTY_KEY);
      }
      return true;
    } finally {
      syncing = false;
      if (syncQueued) { syncQueued = false; scheduleSync(hooks?.getState?.()); }
    }
  }

  function canSync() {
    return Boolean(session?.access_token && cloudAvailable && !restoringSession && window.navigator?.onLine !== false);
  }

  function scheduleReconnect() {
    if (!hooks || !session?.access_token || reconnectTimer || window.navigator?.onLine === false) return;
    const delay = [2000, 5000, 15000, 30000][Math.min(reconnectAttempts++, 3)];
    reconnectTimer = window.setTimeout(() => { reconnectTimer = 0; restoreSession(); }, delay);
  }

  function cloudConnectionFailed(error) {
    cloudAvailable = false;
    if ([400, 401, 403].includes(error?.status)) clearCloudSession();
    else scheduleReconnect();
    notify();
  }

  function restoreSession() {
    if (restoringSession) return restoringSession;
    if (!hooks) return Promise.resolve(false);
    clearTimeout(reconnectTimer);
    reconnectTimer = 0;
    cloudAvailable = false;
    const version = sessionVersion;
    session = read(SESSION_KEY);
    notify();
    restoringSession = (async () => {
      if (!session?.access_token || window.navigator?.onLine === false) return false;
      try {
        const token = await activeToken();
        if (version !== sessionVersion) return false;
        const response = await fetch(`${PROJECT_URL}/auth/v1/user`, { headers: jsonHeaders(token) });
        const user = await responseJson(response);
        if (version !== sessionVersion) return false;
        session.user = user;
        write(SESSION_KEY, session);
        await requireApprovedTeacher();
        if (version !== sessionVersion) return false;
        await ensureClassroomsAndHydrate();
        if (version !== sessionVersion) return false;
        cloudAvailable = window.navigator?.onLine !== false;
        reconnectAttempts = 0;
        return cloudAvailable;
      } catch (error) {
        if (version === sessionVersion) cloudConnectionFailed(error);
        return false;
      }
    })().finally(() => { restoringSession = null; notify(); });
    return restoringSession;
  }

  async function signIn(email, password) {
    requireNumericPin(password);
    sessionVersion += 1;
    cloudAvailable = false;
    const payload = await auth("token?grant_type=password", { email, password });
    session = { ...payload, expires_at: Math.floor(Date.now() / 1000) + (payload.expires_in || 3600) };
    write(SESSION_KEY, session);
    await requireApprovedTeacher();
    await ensureClassroomsAndHydrate();
    cloudAvailable = window.navigator?.onLine !== false;
    clearTimeout(reconnectTimer);
    reconnectTimer = 0;
    reconnectAttempts = 0;
    notify();
    return getAccount();
  }

  async function signUp(email, password, displayName = "") {
    requireNumericPin(password);
    const payload = await auth("signup", {
      email,
      password,
      data: { display_name: displayName || "" }
    });
    if (payload?.access_token) {
      session = { ...payload, expires_at: Math.floor(Date.now() / 1000) + (payload.expires_in || 3600) };
      write(SESSION_KEY, session);
      await createPendingProfile(displayName);
      clearCloudSession();
      notify();
    }
    return { pending: true, email };
  }

  function passwordResetRedirectUrl() {
    return PASSWORD_RESET_URL;
  }

  async function requestPasswordReset(email) {
    return auth("recover", { email, redirect_to: passwordResetRedirectUrl() });
  }

  function capturePasswordRecovery() {
    if (new URLSearchParams(location.search).get(PASSWORD_RESET_FLAG) !== "1") return false;
    const hash = new URLSearchParams(location.hash.replace(/^#/, ""));
    const accessToken = hash.get("access_token");
    if (!accessToken) return false;
    session = {
      access_token: accessToken,
      refresh_token: hash.get("refresh_token") || "",
      expires_at: Math.floor(Date.now() / 1000) + Number(hash.get("expires_in") || 3600)
    };
    write(SESSION_KEY, session);
    return true;
  }

  async function updatePassword(password) {
    requireNumericPin(password);
    const token = await activeToken();
    const response = await fetch(`${PROJECT_URL}/auth/v1/user`, {
      method: "PUT",
      headers: jsonHeaders(token),
      body: JSON.stringify({ password })
    });
    const user = await responseJson(response);
    session = { ...session, user };
    write(SESSION_KEY, session);
    return user;
  }

  async function signOut() {
    try { if (session?.access_token) await auth("logout", {}, session.access_token); } catch { /* local sign-out is enough */ }
    clearCloudSession();
    notify();
  }

  function scheduleSync(state) {
    if (!session?.access_token) return;
    if (!canSync()) { scheduleReconnect(); return; }
    clearTimeout(syncTimer);
    syncTimer = window.setTimeout(() => syncState(hooks?.getState?.() || state).catch(() => {}), 700);
  }

  function markPointsDirty() {
    write(POINTS_DIRTY_KEY, crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`);
  }

  function schedulePointSync(state) {
    markPointsDirty();
    if (!session?.access_token) return;
    if (!canSync()) { scheduleReconnect(); return; }
    clearTimeout(pointSyncTimer);
    pointSyncTimer = window.setTimeout(() => syncState(hooks?.getState?.() || state).catch(() => {}), POINT_SYNC_DELAY);
  }

  function syncPointsNow(state) {
    if (!session?.access_token) return Promise.resolve(false);
    markPointsDirty();
    clearTimeout(pointSyncTimer);
    if (!canSync()) { scheduleReconnect(); return Promise.resolve(false); }
    return syncState(state);
  }

  async function syncState(state) {
    if (!canSync()) await restoreSession();
    if (!canSync()) throw new Error("Cloud connection is unavailable. Reconnecting automatically.");
    try { return await pushState(state); }
    catch (error) { cloudConnectionFailed(error); throw error; }
  }

  function getAccount() { return { signedIn: Boolean(session?.access_token), email: session?.user?.email || "", canSync: canSync() }; }

  window.addEventListener("offline", () => {
    cloudAvailable = false;
    clearTimeout(reconnectTimer);
    reconnectTimer = 0;
    notify();
  });
  window.addEventListener("online", () => { if (hooks && read(SESSION_KEY)?.access_token) restoreSession(); });
  window.addEventListener("focus", () => { if (hooks && session?.access_token && !canSync()) restoreSession(); });

  window.TeacherCloud = {
    initialize(nextHooks) { hooks = nextHooks; restoreSession(); },
    signIn,
    signUp,
    requestPasswordReset,
    capturePasswordRecovery,
    updatePassword,
    signOut,
    scheduleSync,
    recordRosterRemovals,
    schedulePointSync,
    syncPointsNow,
    syncNow: () => syncState(hooks?.getState?.()),
    canSync,
    getAccount,
    isSignedIn: () => Boolean(session?.access_token)
  };
})();
