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
  let syncTail = Promise.resolve();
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

  // Absolute targets make a retry safe even if the previous POST succeeded
  // but its response was lost. Classroom IDs also survive offline navigation.
  const POINT_QUEUE_KEY = "fpTeacherPendingScoresV2";
  const CACHE_OWNER_KEY = "fpTeacherClassroomCacheOwnerV1";
  const confirmedKey = owner => `fpTeacherConfirmedScoresV2:${owner}`;

  function restoreLocalScores(classrooms) {
    const owner = localStorage.getItem(CACHE_OWNER_KEY) || read(SESSION_KEY)?.user?.id;
    const confirmed = read(confirmedKey(owner)) || {};
    const queue = read(POINT_QUEUE_KEY) || {};
    for (const room of classrooms) {
      const pending = queue[room.id];
      if (pending?.owner && pending.owner !== owner) continue;
      if (pending?.action === "rename") room.name = pending.name;
      for (const student of room.roster) {
        const fields = pending?.fields?.[student.id];
        if (fields) Object.assign(student, localStudent({ ...cloudStudent(student, 0, room.id), ...fields }));
        student.points = pending?.scores[student.id]?.points ?? confirmed[student.id] ?? student.points;
      }
    }
  }

  function editRoom(classroomId, edit) {
    const queue = read(POINT_QUEUE_KEY) || {};
    const owner = session?.user?.id || localStorage.getItem(CACHE_OWNER_KEY) || read(SESSION_KEY)?.user?.id;
    const room = queue[classroomId] ||= {
      owner, name: hooks?.getState?.()?.classrooms?.find(item => item.id === classroomId)?.name, scores: {}
    };
    if (room.owner && room.owner !== owner) throw new Error("Classroom account changed.");
    const result = edit(room);
    write(POINT_QUEUE_KEY, queue);
    return result;
  }

  function recordClassroomChange(classroom, action) {
    editRoom(classroom.id, room => {
      room.name = classroom.name;
      if (action !== "rename" || room.action !== "create") room.action = action;
    });
  }

  function recordStudentFields(classroomId, student, fields) {
    if (!session?.user?.id && !read(SESSION_KEY)?.user?.id) return;
    editRoom(classroomId, room => {
      const row = cloudStudent(student, 0, classroomId);
      const changes = (room.fields ||= {})[student.id] ||= {};
      for (const field of fields) changes[field] = row[field];
    });
  }

  function recordPointChanges(classroomId, students, delta) {
    const targets = editRoom(classroomId, room => {
      const confirmed = read(confirmedKey(room.owner)) || {};
      return students.map(student => {
        const previous = room.scores[student.id];
        const current = previous?.points ?? confirmed[student.id] ?? (Number(student.points) || 0);
        const points = delta === null ? 0 : current + delta;
        room.scores[student.id] = {
          points, reset: delta === null || Boolean(previous?.reset),
          high: Math.max(previous?.high ?? current, current),
          student: { ...student, points }
        };
        return points;
      });
    });
    students.forEach((student, index) => { student.points = targets[index]; });
  }

  function pendingScores() {
    const localIds = new Set(localClassrooms(hooks?.getState?.()).map(room => room.id));
    return Object.entries(read(POINT_QUEUE_KEY) || {}).filter(([id, room]) =>
      room.owner ? room.owner === session?.user?.id : localIds.has(id));
  }

  function serializeSync(task) {
    const version = sessionVersion;
    const userId = session?.user?.id;
    const run = () => {
      if (version !== sessionVersion || userId !== session?.user?.id) throw new Error("Cloud session changed.");
      return task();
    };
    const next = syncTail.then(() => window.navigator?.locks?.request
      ? window.navigator.locks.request("teacher-classroom-sync", run) : run());
    syncTail = next.catch(() => {});
    return next;
  }

  function recordRosterRemovals(classroomId, previousRoster, nextRoster) {
    const key = rosterDeletionKey();
    if (!key || !classroomId) return;
    const previous = new Map(previousRoster.map((s, i) => [s.id, cloudStudent(s, i, classroomId)]));
    editRoom(classroomId, room => {
      nextRoster.forEach((student, index) => {
        const before = previous.get(student.id);
        const row = cloudStudent(student, index, classroomId);
        if (!before) (room.additions ||= {})[student.id] = row;
        else for (const field of ["name", "gender", "sort_order"]) {
          if (row[field] !== before[field]) ((room.fields ||= {})[student.id] ||= {})[field] = row[field];
        }
      });
    });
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

  async function ensureClassroomsAndHydrate(manual = false) {
    const version = sessionVersion;
    const userId = session?.user?.id;
    if (!userId) throw new Error("Your session is missing a user.");
    const owner = localStorage.getItem(CACHE_OWNER_KEY);
    const switching = owner && owner !== userId;
    const localState = switching ? {} : hooks?.getState?.() || {};
    // Point updates are stored locally immediately. Flush them before reading the
    // cloud snapshot so a closed tab cannot lose an unsent score update.
    const hasChanges = () => pendingScores().length || (!switching && read(POINTS_DIRTY_KEY)) ||
      Object.keys(read(rosterDeletionKey()) || {}).length;
    let classrooms = hasChanges() ? await pushState(localState, true) : await readCloudClassrooms();
    if (version !== sessionVersion) return;
    if (hasChanges()) return ensureClassroomsAndHydrate(manual);
    const localRooms = localClassrooms(localState);
    const cloudHasStudents = classrooms.some((classroom) => classroom.roster.length);
    const localHasStudents = localRooms.some((classroom) => classroom.roster?.length);

    if (!classrooms.length && (switching || owner)) {
      classrooms = await pushState({ classrooms: [{ id: crypto.randomUUID(), name: "My Classroom", roster: [] }] }, true, 0, true);
    } else if (!classrooms.length && localRooms.length) {
      classrooms = await pushState(localState, true, 0, true);
    } else if (!owner && !cloudHasStudents && localHasStudents && !read(confirmedKey(userId))) {
      const merged = localRooms.map((classroom, index) => index === 0
        ? { ...classroom, id: classrooms[0].id, name: classrooms[0].name }
        : classroom);
      hooks?.applyState?.({ classrooms: merged, activeClassroomId: merged[0]?.id || "" });
      classrooms = await pushState(hooks?.getState?.(), true, 0, true);
    }

    if (version === sessionVersion && !classrooms.length) throw new Error("No classroom available for this account.");
    if (version === sessionVersion && !hasChanges()) {
      const storedId = (manual && localState.activeClassroomId) || localStorage.getItem(CLASSROOM_KEY) || "";
      const activeClassroomId = classrooms.some((classroom) => classroom.id === storedId) ? storedId : classrooms[0].id;
      localStorage.setItem(CLASSROOM_KEY, activeClassroomId);
      localStorage.setItem(CACHE_OWNER_KEY, userId);
      write(confirmedKey(userId), Object.fromEntries(classrooms.flatMap(room => room.roster.map(s => [s.id, s.points]))));
      hooks?.applyState?.({ classrooms, activeClassroomId });
    }
  }

  async function pushState(state, hydrate = false, attempt = 0, bootstrap = false) {
    if (!session?.access_token) throw new Error("Please sign in first.");
    const version = sessionVersion;
    const scoresMarker = localStorage.getItem(POINT_QUEUE_KEY);
    const scores = new Map(pendingScores());
    const dirtyMarker = localStorage.getItem(POINTS_DIRTY_KEY);
    const explicitMarker = localStorage.getItem(EXPLICIT_CHANGE_KEY);
    const deletionKey = rosterDeletionKey();
    const deletionMarker = localStorage.getItem(deletionKey);
    const deletions = read(deletionKey) || {};
    const markersChanged = () => version !== sessionVersion || localStorage.getItem(deletionKey) !== deletionMarker ||
      localStorage.getItem(POINT_QUEUE_KEY) !== scoresMarker ||
      localStorage.getItem(POINTS_DIRTY_KEY) !== dirtyMarker ||
      localStorage.getItem(EXPLICIT_CHANGE_KEY) !== explicitMarker;
    const checkCurrent = () => {
      if (markersChanged()) throw new Error("Scores changed during sync. Please retry.");
    };
    try {
      const userId = session.user.id;
      const confirmedScores = read(confirmedKey(userId)) || {};
      const allClassrooms = localClassrooms(state);
      const activeClassroomId = state?.activeClassroomId || allClassrooms[0]?.id || "";
      const legacyDirty = hydrate && dirtyMarker && !scores.size && !Object.keys(confirmedScores).length;
      const classrooms = allClassrooms.filter(room => bootstrap || legacyDirty || room.id === activeClassroomId || scores.has(room.id));
      for (const [id, entry] of scores) {
        if (!classrooms.some(room => room.id === id) && entry.name) classrooms.push({ id, name: entry.name, roster: [] });
      }
      if (!classrooms.length || [...scores.keys()].some(id => !classrooms.some(room => room.id === id))) {
        throw new Error("A classroom with pending points is unavailable. Scores are still saved locally.");
      }
      for (const [roomId, students] of Object.entries(deletions)) {
        for (const studentId of Object.keys(students)) {
          checkCurrent();
          const filter = `classroom_id=eq.${encodeURIComponent(roomId)}&id=eq.${encodeURIComponent(studentId)}`;
          await rest(`classroom_students?${filter}`, { method: "DELETE" });
          const remaining = await rest(`classroom_students?select=id&${filter}`);
          if (remaining.length) throw new Error("Student removal was not accepted by the cloud. Please check database delete permissions.");
        }
      }
      const studentRows = [];
      const verifyPoints = new Set();
      const updates = [];
      const inserts = [];
      for (const room of classrooms) {
        checkCurrent();
        const entry = scores.get(room.id) || {};
        const roomFilter = `id=eq.${encodeURIComponent(room.id)}&owner_id=eq.${encodeURIComponent(userId)}`;
        if (entry.action === "delete") {
          await rest(`classrooms?${roomFilter}`, { method: "DELETE" });
          if ((await rest(`classrooms?select=id&${roomFilter}`)).length) throw new Error("Classroom removal failed.");
          continue;
        }
        if (entry.action === "create" || bootstrap) {
          await rest("classrooms?on_conflict=id", {
            method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
            body: JSON.stringify([{ id: room.id, owner_id: userId, name: entry.name || room.name || "My Classroom" }])
          });
        }
        if (entry.action === "rename" || entry.action === "create") {
          const result = await rest(`classrooms?${roomFilter}&select=id,name`, {
            method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ name: entry.name })
          });
          if (result[0]?.name !== entry.name) throw new Error("Classroom name could not be verified.");
        }
        const cloudStudents = await rest(`classroom_students?select=id,name,points,stars,avatar_id,gender,sort_order&classroom_id=eq.${encodeURIComponent(room.id)}&order=sort_order.asc`);
        checkCurrent();
        const remote = new Map(cloudStudents.map(student => [student.id, student]));
        const local = new Map(room.roster.map((student, index) => [student.id, cloudStudent(student, index, room.id)]));
        const ids = new Set([...local.keys(), ...Object.keys(entry.scores || {}), ...Object.keys(entry.fields || {}), ...Object.keys(entry.additions || {})]);
        for (const id of ids) {
          if (deletions[room.id]?.[id]) continue;
          const saved = remote.get(id);
          const change = entry.scores?.[id];
          const fields = { ...entry.fields?.[id] };
          // A missing remote row may have been deleted in another tab or device.
          // Only an explicit addition or first-time import can create a student.
          if (!saved) {
            const added = entry.additions?.[id] || (bootstrap && local.get(id));
            if (added) {
              const row = { ...added, ...fields, points: change?.points ?? added.points };
              inserts.push(row);
              verifyPoints.add(id);
              studentRows.push(row);
            }
            continue;
          }
          const remotePoints = Number(saved.points) || 0;
          let points = remotePoints;
          if (change) points = change.reset || remotePoints <= change.high ? change.points : Math.max(remotePoints, change.points);
          else if (legacyDirty && local.has(id)) points = Math.max(remotePoints, local.get(id).points);
          if (points !== remotePoints) fields.points = points;
          if (change || "points" in fields) verifyPoints.add(id);
          for (const key of Object.keys(fields)) if (fields[key] === saved[key]) delete fields[key];
          if (Object.keys(fields).length) updates.push({ id, roomId: room.id, fields, saved });
          studentRows.push({ id, classroom_id: room.id, points });
        }
      }
      if (inserts.length) {
        checkCurrent();
        const added = await rest("classroom_students?on_conflict=id&select=id,classroom_id,points", {
          method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
          body: JSON.stringify(inserts)
        });
        if (added.length !== inserts.length || inserts.some(row => !added.some(item =>
          item.id === row.id && item.classroom_id === row.classroom_id && Number(item.points) === row.points))) {
          throw new Error("New students could not be verified. Local changes are pending.");
        }
      }
      // Compare and update in one server operation. A concurrent change yields
      // zero rows, so retry against a fresh snapshot without clearing the queue.
      for (const { id, roomId, fields, saved } of updates) {
        checkCurrent();
        let filter = `id=eq.${encodeURIComponent(id)}&classroom_id=eq.${encodeURIComponent(roomId)}`;
        if ("points" in fields) filter += saved.points == null ? "&points=is.null" : `&points=eq.${Number(saved.points)}`;
        const written = await rest(`classroom_students?${filter}&select=id,${Object.keys(fields).join(",")}`, {
          method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(fields)
        });
        if (!written.length && attempt < 3) {
          checkCurrent();
          return pushState(state, hydrate, attempt + 1, bootstrap);
        }
        if (written[0]?.id !== id || Object.keys(fields).some(key => written[0][key] !== fields[key])) {
          throw new Error("Cloud changes could not be verified. Local changes are pending.");
        }
      }

      checkCurrent();
      const snapshot = hydrate ? await readCloudClassrooms() : null;
      checkCurrent();
      if (snapshot) {
        const received = new Map(snapshot.flatMap(room => room.roster.map(s => [s.id, s.points])));
        if (studentRows.some(row => verifyPoints.has(row.id) && received.get(row.id) !== row.points)) {
          throw new Error("Cloud scores could not be verified. Local changes are pending.");
        }
        for (const row of studentRows) if (received.has(row.id)) row.points = received.get(row.id);
      }
      for (const row of studentRows) confirmedScores[row.id] = row.points;
      write(confirmedKey(userId), confirmedScores);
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
      classrooms.forEach(room => knownClassroomIds.add(room.id));
      localStorage.setItem(CLASSROOM_KEY, activeClassroomId);
      const queue = read(POINT_QUEUE_KEY) || {};
      for (const id of scores.keys()) delete queue[id];
      if (Object.keys(queue).length) write(POINT_QUEUE_KEY, queue);
      else clear(POINT_QUEUE_KEY);
      clear(EXPLICIT_CHANGE_KEY);
      clear(POINTS_DIRTY_KEY);
      const merged = new Map(studentRows.map(row => [row.id, row.points]));
      let changed = false;
      for (const room of classrooms) {
        for (const student of room.roster) {
          if (!merged.has(student.id) || student.points === merged.get(student.id)) continue;
          student.points = merged.get(student.id);
          changed = true;
        }
      }
      if (changed) hooks?.onScoresMerged?.();
      return snapshot || true;
    } catch (error) {
      if (version === sessionVersion && attempt < 3 && markersChanged() &&
          (!localStorage.getItem(CACHE_OWNER_KEY) || localStorage.getItem(CACHE_OWNER_KEY) === session?.user?.id)) {
        return pushState(hooks?.getState?.() || state, hydrate, attempt + 1, bootstrap);
      }
      throw error;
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
        await serializeSync(ensureClassroomsAndHydrate);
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
    await serializeSync(ensureClassroomsAndHydrate);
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

  async function syncState(state, manual = false) {
    if (!canSync()) await restoreSession();
    if (!canSync()) throw new Error("Cloud connection is unavailable. Reconnecting automatically.");
    try {
      return await serializeSync(async () => {
        if (!manual) return pushState(hooks?.getState?.() || state);
        await ensureClassroomsAndHydrate(true);
        return true;
      });
    }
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
    restoreLocalScores,
    recordClassroomChange,
    recordStudentFields,
    recordPointChanges,
    recordRosterRemovals,
    schedulePointSync,
    syncPointsNow,
    syncNow: () => syncState(hooks?.getState?.(), true),
    canSync,
    getAccount,
    isSignedIn: () => Boolean(session?.access_token)
  };
})();
