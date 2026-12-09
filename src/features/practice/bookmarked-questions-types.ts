import type { QuestionOption } from "@/features/practice/practice-service";

export interface BookmarkedQuestionProgressItem {
  questionId: number;
  chapterId: number;
  isCritical: boolean;
  selectedAnswer?: string | null;
  isCorrect?: boolean | null;
  bookmarkedAt?: string | null;
  lastAnsweredAt?: string | null;
}

export interface BookmarkChapterCount {
  chapterId: number;
  count: number;
}

export interface BookmarkedQuestionsOverview {
  licenseClass: string;
  totalBookmarkedQuestions: number;
  hasBookmarkedQuestions: boolean;
  byChapter: BookmarkChapterCount[];
  questions: BookmarkedQuestionProgressItem[];
}

export interface HydratedBookmarkedQuestion {
  questionId: number;
  chapterId: number;
  chapterTitle: string;
  questionText: string;
  options: QuestionOption[];
  isCritical: boolean;
  correctAnswer?: string | null;
  explanation?: string | null;
  imageUrl?: string | null;
  mediaFileId?: string | null;
  selectedAnswer?: string | null;
  isCorrect?: boolean | null;
  bookmarkedAt?: string | null;
}
