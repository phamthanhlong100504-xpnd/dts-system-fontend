import policy from '../data/exam-matrix-policy.json';
import type {MatrixPolicy, PresetDetail, PresetSummary} from './read-contract';

const roman = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export function standardProfile(matrix: MatrixPolicy | undefined, draft: PresetSummary) {
  if (!matrix || draft.status !== 'DRAFT' || matrix.licenseClass !== draft.licenseClass
      || draft.bankVersion !== policy.bankVersion || matrix.bankVersion !== draft.bankVersion
      || matrix.matrixPolicyVersion !== policy.id) return null;
  const profile = policy.profiles.find(p => p.licenseClasses.includes(draft.licenseClass));
  const groups = matrix.chapterGroups;
  if (!profile || !groups || matrix.totalQuestions !== profile.totalQuestions
      || matrix.durationMinutes !== profile.durationMinutes
      || matrix.requiredCorrect !== profile.passingCorrectAnswers
      || matrix.criticalQuestionCount !== profile.criticalQuestionCount
      || matrix.criticalQuestionCount !== 1
      || Object.keys(groups).length !== profile.topics.length
      || Object.keys(matrix.chapterQuotas).length !== profile.topics.length) return null;
  const quotas = profile.topics.map(topic => {
    const key = String(topic.sourceChapterIds[0]);
    const ids = groups[key];
    if (!ids || ids.length !== topic.sourceChapterIds.length
        || ids.some((id, i) => id !== topic.sourceChapterIds[i])
        || matrix.chapterQuotas[key] !== topic.questionCount) return null;
    return {key, ids, count: topic.questionCount, label: 'Chương ' + ids.map(id => roman[id - 1]).join(' hoặc ')};
  });
  const confirmed = quotas.filter((q): q is NonNullable<typeof q> => q !== null);
  if (confirmed.length !== quotas.length ||
      confirmed.reduce((n, q) => n + q.count, matrix.criticalQuestionCount) !== matrix.totalQuestions) return null;
  return {matrix, quotas: confirmed};
}

export type StandardProfile = NonNullable<ReturnType<typeof standardProfile>>;

export function standardRequest(profile: StandardProfile) {
  return {
    standardMatrix: true as const,
    replaceExisting: true as const,
    chapters: [] as [],
    durationMinutes: profile.matrix.durationMinutes,
  };
}

// Check the saved draft again after any manual edit. The API also supports custom sets.
export function matrixDifference(detail: PresetDetail, profile: StandardProfile): string | null {
  const {metadata: meta, questionItems: items} = detail;
  const {matrix, quotas} = profile;
  if (meta.licenseClass !== matrix.licenseClass || meta.bankVersion !== matrix.bankVersion)
    return 'Hạng hoặc ngân hàng câu hỏi đã thay đổi.';
  if (meta.durationMinutes !== matrix.durationMinutes) return 'Thời gian chuẩn là ' + matrix.durationMinutes + ' phút.';
  if (meta.totalQuestions !== matrix.totalQuestions || items.length !== matrix.totalQuestions)
    return 'Đề chuẩn cần đủ ' + matrix.totalQuestions + ' câu.';
  if (items.some(q => !q.active) || new Set(items.map(q => q.questionId)).size !== items.length
      || new Set(items.map(q => q.sourceQuestionId)).size !== items.length)
    return 'Danh sách có câu bị trùng hoặc đã ngừng sử dụng.';
  const ordinary = items.filter(q => !q.criticalForLicense);
  if (items.length - ordinary.length !== matrix.criticalQuestionCount)
    return 'Đề chuẩn cần đúng 1 câu điểm liệt theo hạng.';
  for (const group of quotas) {
    const actual = ordinary.filter(q => group.ids.includes(q.chapter)).length;
    if (actual !== group.count) return group.label + ' có ' + actual + '/' + group.count + ' câu thường.';
  }
  return null;
}
