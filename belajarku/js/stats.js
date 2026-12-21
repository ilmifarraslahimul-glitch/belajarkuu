/**
 * BELAJARKU 5.0.0 — Single Source of Truth for Statistics, Analytics & Achievements
 * All dashboard numbers, charts, streaks, weakness detection, and achievements
 * are derived strictly from persisted IndexedDB records.
 */

import {
  getAllDatabaseData,
  getLocalDateString,
  markAchievementUnlocked
} from './db.js';

export const UTBK_SUBTESTS = [
  { key: 'pu', label: 'Penalaran Umum (PU)', short: 'PU' },
  { key: 'ppu', label: 'Pengetahuan & Pemahaman Umum (PPU)', short: 'PPU' },
  { key: 'pbm', label: 'Pemahaman Bacaan & Menulis (PBM)', short: 'PBM' },
  { key: 'pk', label: 'Pengetahuan Kuantitatif (PK)', short: 'PK' },
  { key: 'lbi', label: 'Literasi Bahasa Indonesia', short: 'Lit. Ind' },
  { key: 'lbe', label: 'Literasi Bahasa Inggris', short: 'Lit. Ing' },
  { key: 'pm', label: 'Penalaran Matematika', short: 'PM' }
];

export const INTEN_SUBTESTS = [
  { key: 'pu', label: 'PU', short: 'PU' },
  { key: 'pk', label: 'PK', short: 'PK' },
  { key: 'indo', label: 'Bahasa Indonesia', short: 'B. Ind' },
  { key: 'ing', label: 'Bahasa Inggris', short: 'B. Ing' },
  { key: 'mat', label: 'Matematika', short: 'Mat' },
  { key: 'fis', label: 'Fisika', short: 'Fis' },
  { key: 'kim', label: 'Kimia', short: 'Kim' },
  { key: 'bio', label: 'Biologi', short: 'Bio' }
];

export const BUILTIN_ACHIEVEMENTS = [
  // Streak
  { id: 'streak-1', category: 'Streak', title: 'Langkah Pertama', description: 'Belajar selama 1 hari berturut-turut.', icon: '🌱', metric: 'streak', target: 1 },
  { id: 'streak-3', category: 'Streak', title: 'Mulai Konsisten', description: 'Pertahankan streak belajar 3 hari berturut-turut.', icon: '🔥', metric: 'streak', target: 3 },
  { id: 'streak-7', category: 'Streak', title: 'Pejuang Mingguan', description: 'Belajar 7 hari berturut-turut tanpa putus.', icon: '⚡', metric: 'streak', target: 7 },
  { id: 'streak-14', category: 'Streak', title: 'Dua Minggu Ambis', description: 'Capai streak belajar 14 hari berturut-turut.', icon: '🚀', metric: 'streak', target: 14 },
  { id: 'streak-30', category: 'Streak', title: 'Master Konsistensi', description: 'Luar biasa! Streak 30 hari berturut-turut.', icon: '👑', metric: 'streak', target: 30 },
  { id: 'streak-60', category: 'Streak', title: 'Disiplin Baja', description: 'Pertahankan streak 60 hari berturut-turut.', icon: '💎', metric: 'streak', target: 60 },
  { id: 'streak-100', category: 'Streak', title: 'Legenda UTBK', description: 'Streak 100 hari berturut-turut menuju PTN impian!', icon: '🏆', metric: 'streak', target: 100 },

  // Sesi Belajar
  { id: 'session-1', category: 'Sesi Belajar', title: 'Catatan Perdana', description: 'Catat sesi belajar harian pertama kamu.', icon: '📝', metric: 'sessions', target: 1 },
  { id: 'session-5', category: 'Sesi Belajar', title: 'Pemanasan Serius', description: 'Selesaikan 5 sesi belajar tercatat.', icon: '📘', metric: 'sessions', target: 5 },
  { id: 'session-15', category: 'Sesi Belajar', title: 'Pembelajar Tekun', description: 'Selesaikan 15 sesi belajar tercatat.', icon: '📚', metric: 'sessions', target: 15 },
  { id: 'session-30', category: 'Sesi Belajar', title: 'Maraton Belajar', description: 'Selesaikan 30 sesi belajar tercatat.', icon: '🎯', metric: 'sessions', target: 30 },
  { id: 'session-50', category: 'Sesi Belajar', title: 'Mesin Belajar', description: 'Selesaikan 50 sesi belajar tercatat.', icon: '🌟', metric: 'sessions', target: 50 },

  // Tryout UTBK
  { id: 'utbk-1', category: 'Tryout UTBK', title: 'Uji Nyali UTBK', description: 'Ikuti dan catat 1 kali Tryout UTBK.', icon: '🎓', metric: 'utbk_count', target: 1 },
  { id: 'utbk-5', category: 'Tryout UTBK', title: 'Terlatih Tryout', description: 'Ikuti 5 kali Tryout UTBK.', icon: '📊', metric: 'utbk_count', target: 5 },
  { id: 'utbk-10', category: 'Tryout UTBK', title: 'Veteran UTBK', description: 'Ikuti 10 kali Tryout UTBK.', icon: '🎖️', metric: 'utbk_count', target: 10 },

  // Tryout INTEN
  { id: 'inten-1', category: 'Tryout INTEN', title: 'Debut INTEN', description: 'Ikuti dan catat 1 kali Tryout Mapel INTEN.', icon: '🧪', metric: 'inten_count', target: 1 },
  { id: 'inten-5', category: 'Tryout INTEN', title: 'Pejuang INTEN', description: 'Ikuti 5 kali Tryout Mapel INTEN.', icon: '🔬', metric: 'inten_count', target: 5 },

  // Nilai UTBK
  { id: 'score-500', category: 'Skor UTBK', title: 'Tembus 500+', description: 'Raih rata-rata skor Tryout UTBK minimal 500.', icon: '🥉', metric: 'utbk_max_score', target: 500 },
  { id: 'score-600', category: 'Skor UTBK', title: 'Tembus 600+', description: 'Raih rata-rata skor Tryout UTBK minimal 600.', icon: '🥈', metric: 'utbk_max_score', target: 600 },
  { id: 'score-700', category: 'Skor UTBK', title: 'Tembus 700+', description: 'Raih rata-rata skor Tryout UTBK minimal 700.', icon: '🥇', metric: 'utbk_max_score', target: 700 },
  { id: 'score-800', category: 'Skor UTBK', title: 'Elite 800+', description: 'Raih rata-rata skor Tryout UTBK minimal 800.', icon: '💠', metric: 'utbk_max_score', target: 800 },
  { id: 'score-900', category: 'Skor UTBK', title: 'Skor Sempurna 900+', description: 'Raih rata-rata skor Tryout UTBK minimal 900.', icon: '🌠', metric: 'utbk_max_score', target: 900 },

  // Materi / Jam & Soal
  { id: 'mat-5', category: 'Materi & Latihan', title: 'Penuntas Materi', description: 'Tuntaskan 5 topik/bab atau catatan materi belajar.', icon: '📖', metric: 'materials', target: 5 },
  { id: 'mat-20', category: 'Materi & Latihan', title: 'Kolektor Bab', description: 'Tuntaskan 20 topik/bab atau sumber belajar.', icon: '🏛️', metric: 'materials', target: 20 },
  { id: 'q-100', category: 'Materi & Latihan', title: '100 Soal Takluk', description: 'Kerjakan total 100 soal latihan.', icon: '✍️', metric: 'questions', target: 100 },
  { id: 'q-500', category: 'Materi & Latihan', title: '500 Soal Takluk', description: 'Kerjakan total 500 soal latihan.', icon: '💪', metric: 'questions', target: 500 }
];

function parseLocalDate(dateStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function addDaysLocal(dateStr, deltaDays) {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateString(dt);
}

/**
 * Calculate active study streak strictly from valid studyLogs (local timezone).
 * Tryouts alone do NOT count unless recorded as a studyLog.
 */
export function calculateStreak(studyLogs = []) {
  const validDatesSet = new Set();
  for (const log of studyLogs) {
    if (!log || !log.date) continue;
    const isValid =
      Number(log.duration) > 0 ||
      Number(log.questionCount) > 0 ||
      Boolean(log.bookTitle) ||
      Boolean(log.notes) ||
      Boolean(log.subjectId);
    if (isValid) {
      validDatesSet.add(log.date);
    }
  }

  const todayStr = getLocalDateString(new Date());
  const yesterdayStr = addDaysLocal(todayStr, -1);
  const studiedToday = validDatesSet.has(todayStr);

  let currentStreak = 0;
  let cursor = studiedToday ? todayStr : validDatesSet.has(yesterdayStr) ? yesterdayStr : null;

  while (cursor && validDatesSet.has(cursor)) {
    currentStreak++;
    cursor = addDaysLocal(cursor, -1);
  }

  // Also compute longest historical streak
  const sortedDates = [...validDatesSet].sort();
  let longestStreak = 0;
  let running = 0;
  let prev = null;
  for (const dt of sortedDates) {
    if (prev && addDaysLocal(prev, 1) === dt) {
      running++;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prev = dt;
  }

  return {
    currentStreak,
    longestStreak,
    studiedToday,
    activeDatesSet: validDatesSet
  };
}

export function formatHours(hours) {
  const num = Number(hours) || 0;
  if (num === 0) return '0';
  return Number.isInteger(num) ? String(num) : num.toFixed(1).replace(/\.0$/, '');
}

/**
 * Compute all core dashboard metrics from database snapshot.
 */
export function computeDashboardMetrics(data) {
  const studyLogs = data.studyLogs || [];
  const tryoutsUtbk = data.tryoutsUtbk || [];
  const tryoutsInten = data.tryoutsInten || [];
  const mistakes = data.mistakes || [];

  const totalHours = studyLogs.reduce((acc, log) => acc + (Number(log.duration) || 0), 0);
  const totalQuestions = studyLogs.reduce((acc, log) => acc + (Number(log.questionCount) || 0), 0);
  const utbkCount = tryoutsUtbk.length;
  const intenCount = tryoutsInten.length;

  const utbkAvgScore =
    utbkCount > 0
      ? Number(
          (
            tryoutsUtbk.reduce((acc, to) => acc + (Number(to.average) || 0), 0) / utbkCount
          ).toFixed(2)
        )
      : 0;

  const utbkMaxScore =
    utbkCount > 0
      ? Math.max(...tryoutsUtbk.map((to) => Number(to.average) || 0))
      : 0;

  const intenAvgTotal =
    intenCount > 0
      ? Number(
          (
            tryoutsInten.reduce((acc, to) => acc + (Number(to.total) || 0), 0) / intenCount
          ).toFixed(2)
        )
      : 0;

  const streakInfo = calculateStreak(studyLogs);

  // Materials completed = logs with chapterPages or bookTitle, or total sessions if logged
  const completedMaterialsCount = studyLogs.filter(
    (l) => Boolean(l.chapterPages?.trim()) || Boolean(l.bookTitle?.trim())
  ).length;

  const latestActivity = studyLogs.length > 0 ? studyLogs[0] : null;

  return {
    totalHours: Number(totalHours.toFixed(2)),
    totalHoursLabel: `${formatHours(totalHours)} Jam`,
    totalQuestions,
    utbkCount,
    intenCount,
    utbkAvgScore,
    utbkMaxScore,
    intenAvgTotal,
    sessionCount: studyLogs.length,
    completedMaterialsCount,
    mistakeCount: mistakes.length,
    streakInfo,
    latestActivity
  };
}

/**
 * Study time distribution per subject/category.
 */
export function computeStudyDistribution(studyLogs = []) {
  const map = new Map();
  let totalHours = 0;

  for (const log of studyLogs) {
    const hrs = Number(log.duration) || 0;
    const label = log.subjectNameSnapshot || 'Lainnya';
    const icon = log.subjectIconSnapshot || '📘';
    const key = log.subjectId || label;
    if (!map.has(key)) {
      map.set(key, { key, label, icon, hours: 0, sessions: 0, questions: 0 });
    }
    const item = map.get(key);
    item.hours += hrs;
    item.sessions += 1;
    item.questions += Number(log.questionCount) || 0;
    totalHours += hrs;
  }

  const items = [...map.values()]
    .map((item) => ({
      ...item,
      hours: Number(item.hours.toFixed(2)),
      percentage: totalHours > 0 ? Number(((item.hours / totalHours) * 100).toFixed(1)) : 0
    }))
    .sort((a, b) => b.hours - a.hours);

  return {
    totalHours: Number(totalHours.toFixed(2)),
    items,
    mostStudied: items[0] || null,
    leastStudied: items.length > 0 ? items[items.length - 1] : null
  };
}

/**
 * Tryout Progress & Automated Weakness Analysis (Strictly separates UTBK and INTEN).
 */
export function computeTryoutAnalysis(mode, data) {
  const isUtbk = mode === 'utbk';
  const subtests = isUtbk ? UTBK_SUBTESTS : INTEN_SUBTESTS;
  const rawList = isUtbk ? data.tryoutsUtbk || [] : data.tryoutsInten || [];
  // Chronological order (oldest -> newest) for trends
  const chronological = [...rawList].sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.createdAt || '').localeCompare(b.createdAt || ''));

  const targetScore = Number(data.profile?.targetScore) || 0;
  const summaryScores = chronological.map((to) => (isUtbk ? Number(to.average) || 0 : Number(to.total) || 0));
  const overallAvg =
    summaryScores.length > 0
      ? Number((summaryScores.reduce((a, b) => a + b, 0) / summaryScores.length).toFixed(2))
      : 0;
  const latestOverall = summaryScores.length > 0 ? summaryScores[summaryScores.length - 1] : 0;

  let targetPercentActual = 0;
  let targetPercentCapped = 0;
  if (isUtbk && targetScore > 0) {
    targetPercentActual = Number(((overallAvg / targetScore) * 100).toFixed(1));
    targetPercentCapped = Math.min(100, Math.max(0, targetPercentActual));
  }

  // Per-subtest analysis
  const subtestStats = subtests.map((st) => {
    const vals = chronological
      .map((to) => ({ date: to.date, name: to.name, value: to.scores?.[st.key] }))
      .filter((entry) => entry.value !== null && entry.value !== undefined && !Number.isNaN(Number(entry.value)))
      .map((entry) => ({ ...entry, value: Number(entry.value) }));

    const avg = vals.length > 0 ? Number((vals.reduce((a, b) => a + b.value, 0) / vals.length).toFixed(2)) : null;
    const latest = vals.length > 0 ? vals[vals.length - 1].value : null;
    const prev = vals.length > 1 ? vals[vals.length - 2].value : null;
    const delta = latest !== null && prev !== null ? Number((latest - prev).toFixed(2)) : null;

    return {
      ...st,
      count: vals.length,
      average: avg,
      latest,
      delta,
      history: vals
    };
  });

  const validSubtests = subtestStats.filter((s) => s.average !== null);
  let weakest = null;
  let advice = '';

  if (validSubtests.length > 0) {
    weakest = [...validSubtests].sort((a, b) => a.average - b.average)[0];
    const deltaText =
      weakest.delta === null
        ? 'Belum ada pembanding tryout sebelumnya.'
        : weakest.delta > 0
        ? `Mengalami kenaikan +${weakest.delta} poin dibanding tryout sebelumnya.`
        : weakest.delta < 0
        ? `Mengalami penurunan ${weakest.delta} poin dibanding tryout sebelumnya.`
        : 'Stabil dibanding tryout sebelumnya.';

    advice = `Fokus prioritaskan latihan soal dan review konsep pada ${weakest.label} (rata-rata ${weakest.average}). ${deltaText} Catat setiap kesalahan soal di Bank Kesalahan agar tidak terulang.`;
  }

  return {
    mode,
    count: chronological.length,
    chronological,
    overallAvg,
    latestOverall,
    targetScore,
    targetPercentActual,
    targetPercentCapped,
    subtestStats,
    weakest,
    advice
  };
}

/**
 * Mistake Bank Weakness Ranking & Trend Analysis.
 */
export function computeMistakeAnalysis(mistakes = []) {
  const bySubject = new Map();
  const byTopic = new Map();
  const byCause = new Map();
  const byMonth = new Map();

  for (const m of mistakes) {
    const subName = m.subjectNameSnapshot || 'Umum';
    const subIcon = m.subjectIconSnapshot || '📘';
    const subKey = m.subjectId || subName;
    if (!bySubject.has(subKey)) {
      bySubject.set(subKey, { label: subName, icon: subIcon, count: 0 });
    }
    bySubject.get(subKey).count++;

    const topicName = (m.topic || 'Lainnya').trim();
    const topicKey = `${subName} — ${topicName}`;
    byTopic.set(topicKey, { topic: topicName, subject: subName, count: (byTopic.get(topicKey)?.count || 0) + 1 });

    const causeName = (m.cause || 'Lainnya').trim();
    byCause.set(causeName, (byCause.get(causeName) || 0) + 1);

    const monthKey = (m.date || getLocalDateString()).slice(0, 7); // YYYY-MM
    byMonth.set(monthKey, (byMonth.get(monthKey) || 0) + 1);
  }

  const subjectRanking = [...bySubject.values()].sort((a, b) => b.count - a.count);
  const topicRanking = [...byTopic.values()].sort((a, b) => b.count - a.count);
  const causeRanking = [...byCause.entries()]
    .map(([cause, count]) => ({ cause, count }))
    .sort((a, b) => b.count - a.count);
  const timeline = [...byMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, count]) => ({ month, count }));

  return {
    total: mistakes.length,
    subjectRanking,
    topicRanking,
    causeRanking,
    timeline,
    topSubject: subjectRanking[0] || null,
    topTopic: topicRanking[0] || null,
    topCause: causeRanking[0] || null
  };
}

/**
 * Evaluate built-in + custom achievements against live database metrics.
 * Unlocks newly reached achievements once and returns newly unlocked items.
 */
export function getMetricValueForAchievement(metric, metrics) {
  switch (metric) {
    case 'streak':
      return metrics.streakInfo.currentStreak;
    case 'sessions':
      return metrics.sessionCount;
    case 'hours':
      return metrics.totalHours;
    case 'questions':
      return metrics.totalQuestions;
    case 'utbk_count':
      return metrics.utbkCount;
    case 'inten_count':
      return metrics.intenCount;
    case 'utbk_max_score':
    case 'utbk_score':
      return metrics.utbkMaxScore;
    case 'materials':
      return metrics.completedMaterialsCount;
    case 'mistakes_reviewed':
      return metrics.mistakeCount;
    default:
      return 0;
  }
}

export async function evaluateAchievements() {
  const data = await getAllDatabaseData();
  const metrics = computeDashboardMetrics(data);
  const unlockedMap = new Map(
    (data.achievementsUnlocked || []).map((u) => [u.id, u.unlockedAt])
  );

  const customList = (data.customAchievements || []).map((ca) => ({
    id: `custom:${ca.id}`,
    rawId: ca.id,
    isCustom: true,
    category: 'Pencapaian Custom',
    title: ca.name,
    description: ca.description || `Capai target ${ca.targetValue}`,
    icon: ca.icon || '🏅',
    metric: ca.type,
    target: Number(ca.targetValue) || 1
  }));

  const allItems = [...BUILTIN_ACHIEVEMENTS, ...customList];
  const newlyUnlocked = [];
  const evaluated = [];

  for (const ach of allItems) {
    const currentVal = getMetricValueForAchievement(ach.metric, metrics);
    const alreadyUnlocked = unlockedMap.has(ach.id);
    const metNow = currentVal >= ach.target;
    let unlocked = alreadyUnlocked || metNow;
    let unlockedAt = unlockedMap.get(ach.id) || null;

    if (metNow && !alreadyUnlocked) {
      const saved = await markAchievementUnlocked(ach.id);
      unlocked = true;
      unlockedAt = saved.unlockedAt;
      newlyUnlocked.push({ ...ach, unlockedAt });
    }

    evaluated.push({
      ...ach,
      currentValue: currentVal,
      progressPercent: Math.min(100, Math.round((currentVal / ach.target) * 100)),
      unlocked,
      unlockedAt
    });
  }

  return {
    metrics,
    evaluated,
    newlyUnlocked
  };
}
