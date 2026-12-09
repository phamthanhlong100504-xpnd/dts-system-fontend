import { practiceApi, progressApi } from "@/lib/api";
import { CHAPTER_META, type Question } from "@/features/practice/practice-service";
import type {
  BookmarkedQuestionProgressItem,
  BookmarkedQuestionsOverview,
  HydratedBookmarkedQuestion,
} from "@/features/practice/bookmarked-questions-types";

function normalizeLicenseClass(licenseClass: string) {
  return licenseClass.trim().toUpperCase();
}

export async function getBookmarkedQuestionsOverview(
  licenseClass: string
): Promise<BookmarkedQuestionsOverview> {
  const normalizedLicense = normalizeLicenseClass(licenseClass);
  if (!normalizedLicense) {
    return {
      licenseClass: "",
      totalBookmarkedQuestions: 0,
      hasBookmarkedQuestions: false,
      byChapter: [],
      questions: [],
    };
  }

  return progressApi.get<BookmarkedQuestionsOverview>(
    `/v1/progress/bookmarks/overview?licenseClass=${encodeURIComponent(
      normalizedLicense
    )}`
  );
}

export async function getHydratedBookmarkedQuestions(
  licenseClass: string
): Promise<HydratedBookmarkedQuestion[]> {
  const normalizedLicense = normalizeLicenseClass(licenseClass);
  if (!normalizedLicense) {
    return [];
  }

  const bookmarkItems = await progressApi.get<BookmarkedQuestionProgressItem[]>(
    `/v1/progress/bookmarks?licenseClass=${encodeURIComponent(normalizedLicense)}`
  );

  if (!Array.isArray(bookmarkItems) || bookmarkItems.length === 0) {
    return [];
  }

  const ids = bookmarkItems.map((item) => item.questionId);
  const details = await practiceApi.get<Question[]>(
    `/v1/questions/batch?ids=${ids.join(",")}&licenseClass=${encodeURIComponent(
      normalizedLicense
    )}`
  );

  const detailById = new Map(
    (details ?? [])
      .filter((q): q is Question & { id: number } => q.id != null)
      .map((q) => [q.id, q] as const)
  );

  return bookmarkItems.flatMap((item) => {
    const detail = detailById.get(item.questionId);
    if (!detail || !detail.questionText) {
      return [];
    }
    const chapterId = detail.chapter ?? item.chapterId;
    const chapterTitle =
      CHAPTER_META[String(chapterId)]?.name ?? `Chương ${chapterId}`;

    return [
      {
        questionId: item.questionId,
        chapterId,
        chapterTitle,
        questionText: detail.questionText,
        options: Array.isArray(detail.options) ? detail.options : [],
        isCritical: Boolean(detail.isCritical ?? item.isCritical),
        correctAnswer: detail.correctAnswer,
        explanation: detail.explanation,
        imageUrl: detail.imageUrl,
        mediaFileId: detail.mediaFileId,
        selectedAnswer: item.selectedAnswer,
        isCorrect: item.isCorrect,
        bookmarkedAt: item.bookmarkedAt,
      },
    ];
  });
}
