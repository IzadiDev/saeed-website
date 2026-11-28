import type { Metadata } from "next";
import { QuizView } from "./QuizView";

export const metadata: Metadata = {
  title: "تست تشخیص نوع پوست و مو — روتین مراقبتی مخصوص شما",
  description: "با پاسخ به چند سوال ساده در کمتر از یک دقیقه، نوع پوست و مشکل موی خود را بشناسید و روتین مراقبتی و محصولات مناسب خودتان را ببینید.",
  alternates: { canonical: "/quiz" },
};

export default function Quiz() {
  return <QuizView />;
}
