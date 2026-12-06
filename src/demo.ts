// Demo exhibition used only if the API is unreachable (mirrors the seed migration).
import type { Exhibit } from "./api";

export const DEMO_EXHIBIT: Exhibit = {
  settings: {
    exhibitTitle: "إبداعات طالباتنا",
    subtitle: "معرض افتراضي لأعمال الطالبات في مادة الفنون البصرية",
    schoolName: "مدرسة النور للتعليم الأساسي",
    teacherName: "أ. مريم بنت سالم الحارثية",
    logoUrl: "",
  },
  artworks: [
    { id: 1, sortOrder: 1, title: "غروب على قلعة نزوى", studentName: "شهد بنت خالد البلوشية", grade: "الصف العاشر", description: "لوحة بالألوان المائية تصوّر القلعة التاريخية ساعة الغروب، مع تدرّجات دافئة تعكس دفء الذاكرة العُمانية.", imageUrl: "/img/art-01.png" },
    { id: 2, sortOrder: 2, title: "سفينة الأجداد", studentName: "ريم بنت سعيد الهنائية", grade: "الصف التاسع", description: "سفينة داو تشق الماء الفيروزي بين الجبال، بضربات فرشاة جريئة تحتفي بتاريخ عُمان البحري.", imageUrl: "/img/art-02.png" },
    { id: 3, sortOrder: 3, title: "ضيافة", studentName: "مريم بنت حمد الكندية", grade: "الصف الثامن", description: "طبيعة صامتة بالباستيل الزيتي للدلّة والتمر والمجمر، رمزًا للكرم وحسن الاستقبال.", imageUrl: "/img/art-03.png" },
    { id: 4, sortOrder: 4, title: "نجمة الزخرفة", studentName: "آمنة بنت ناصر الريامية", grade: "الصف الحادي عشر", description: "تصميم هندسي بألوان الجواش مستلهم من الزخارف الإسلامية، يعتمد التكرار والتناظر حول نجمة مركزية.", imageUrl: "/img/art-04.png" },
    { id: 5, sortOrder: 5, title: "رمال الشرقية", studentName: "لجين بنت علي المعمرية", grade: "الصف العاشر", description: "كثبان رمال الشرقية وقافلة جمال تحت سماء واسعة، بأسلوب تعبيري يبرز حركة الرمال.", imageUrl: "/img/art-05.png" },
    { id: 6, sortOrder: 6, title: "ورد الجبل الأخضر", studentName: "جود بنت يوسف العبرية", grade: "الصف السابع", description: "رسم بالأقلام الملونة للمدرجات الزراعية وقرية جبلية تتفتّح فيها الورود الوردية.", imageUrl: "/img/art-06.png" },
    { id: 7, sortOrder: 7, title: "تحليق", studentName: "غلا بنت عبدالله الشكيلية", grade: "الصف التاسع", description: "عمل بتقنية الكولاج والوسائط المتعددة لصقر يحلّق، باستخدام أوراق مختلفة الملمس.", imageUrl: "/img/art-07.png" },
    { id: 8, sortOrder: 8, title: "نسيج", studentName: "ملاك بنت سالم الوهيبية", grade: "الصف الثاني عشر", description: "تجريد لوني مستوحى من نسيج السدو بخطوطه ومعيّناته الحمراء والسوداء والبيضاء.", imageUrl: "/img/art-08.png" },
    { id: 9, sortOrder: 9, title: "رحلة السلحفاة", studentName: "سارة بنت محمد الفارسية", grade: "الصف الثامن", description: "سلحفاة بحرية تسبح فوق الشعاب المرجانية في رأس الجنز، بألوان مائية زرقاء وخضراء هادئة.", imageUrl: "/img/art-09.png" },
    { id: 10, sortOrder: 10, title: "باب الحارة", studentName: "دانة بنت أحمد السيابية", grade: "الصف الحادي عشر", description: "رسم بالفحم والحبر لباب خشبي عُماني منقوش بمسامير نحاسية، مع تباين قوي بين الضوء والظل.", imageUrl: "/img/art-10.png" },
  ],
};
