import { UiLang } from "../types";

export interface UiStrings {
  brandName: string;
  navTranslate: string;
  navHistory: string;
  navCards: string;
  speakerMode: string;
  textOnlyMode: string;
  flipLayout: string;
  standardLayout: string;
  anonymousOn: string;
  anonymousOff: string;
  anonymousNotice: string;
  smartVadLabel: string;
  darkMode: string;
  lightMode: string;
  speakButton: string;
  finishSpeaking: string;
  listeningPrompt: string;
  translatingState: string;
  completedState: string;
  readyPrompt: string;
  swapLanguages: string;
  searchLanguage: string;
  pinnedLanguages: string;
  allLanguages: string;
  selectLanguage: string;
  replayAudio: string;
  newConversation: string;
  exportPdf: string;
  clearSession: string;
  uploadAudio: string;
  transcribingAudio: string;
  historyEmptyTitle: string;
  historyEmptyDesc: string;
  historyTitle: string;
  turnsCount: string;
  deleteSession: string;
  openSession: string;
  savedLocallyNote: string;
  speakerLabelA: string;
  speakerLabelB: string;
  cardsTitle: string;
  cardsSubtitle: string;
  cardTopicLabel: string;
  cardTopicPlaceholder: string;
  cardPrimaryLabel: string;
  cardTranslatedLabel: string;
  generateCard: string;
  generatingCard: string;
  layersTitle: string;
  editTextTitle: string;
  layerColorLabel: string;
  exportSvg: string;
  moveUp: string;
  moveDown: string;
  micPermissionError: string;
  connectionError: string;
}

export const UI_STRINGS: Record<UiLang, UiStrings> = {
  vi: {
    brandName: "LiveBridge",
    navTranslate: "Phiên dịch",
    navHistory: "Lịch sử",
    navCards: "Thẻ hình ảnh",
    speakerMode: "Bật loa đối thoại",
    textOnlyMode: "Chỉ hiện chữ",
    flipLayout: "Đối diện (Lật 180°)",
    standardLayout: "Cùng chiều",
    anonymousOn: "Ẩn danh: Đang bật",
    anonymousOff: "Lưu lịch sử",
    anonymousNotice: "Chế độ ẩn danh đang bật — cuộc hội thoại này sẽ không được lưu.",
    smartVadLabel: "Lọc giọng nói thông minh",
    darkMode: "Chế độ tối",
    lightMode: "Chế độ sáng",
    speakButton: "Nhấn để nói",
    finishSpeaking: "Hoàn thành nói",
    listeningPrompt: "Đang nghe bạn nói…",
    translatingState: "Đang dịch trực tiếp…",
    completedState: "Đã dịch xong",
    readyPrompt: "Chọn ngôn ngữ và nhấn nút micro bên dưới để bắt đầu trò chuyện.",
    swapLanguages: "Đổi chiều ngôn ngữ",
    searchLanguage: "Tìm trong hơn 70 ngôn ngữ...",
    pinnedLanguages: "Ngôn ngữ chính",
    allLanguages: "Tất cả ngôn ngữ",
    selectLanguage: "Chọn ngôn ngữ",
    replayAudio: "Nghe lại",
    newConversation: "Cuộc hội thoại mới",
    exportPdf: "Xuất PDF",
    clearSession: "Xóa phiên hiện tại",
    uploadAudio: "Dịch tệp âm thanh",
    transcribingAudio: "Đang nhận diện âm thanh...",
    historyEmptyTitle: "Chưa có cuộc hội thoại nào được lưu",
    historyEmptyDesc: "Khi tắt chế độ ẩn danh, mọi lượt dịch hoàn tất sẽ tự động lưu tại đây để xem lại hoặc xuất PDF.",
    historyTitle: "Lịch sử hội thoại",
    turnsCount: "lượt nói",
    deleteSession: "Xóa",
    openSession: "Mở lại",
    savedLocallyNote: "Lưu an toàn trên trình duyệt này · Không cần tài khoản",
    speakerLabelA: "Người nói A",
    speakerLabelB: "Người nghe / B",
    cardsTitle: "Thẻ giao tiếp trực quan",
    cardsSubtitle: "Tạo thẻ SVG nhiều lớp để chỉnh sửa chữ, màu sắc và thứ tự lớp khi cần giơ bảng giao tiếp nhanh.",
    cardTopicLabel: "Tình huống hoặc chủ đề",
    cardTopicPlaceholder: "Ví dụ: Dị ứng hải sản, Hỏi đường ra ga tàu, Xin hóa đơn...",
    cardPrimaryLabel: "Câu chính",
    cardTranslatedLabel: "Câu đã dịch",
    generateCard: "Tạo thẻ trực quan",
    generatingCard: "Đang tạo thẻ...",
    layersTitle: "Các lớp đồ họa",
    editTextTitle: "Chỉnh sửa nội dung chữ",
    layerColorLabel: "Màu lớp nền / điểm nhấn",
    exportSvg: "Tải tệp SVG",
    moveUp: "Lên trên",
    moveDown: "Xuống dưới",
    micPermissionError: "Không thể truy cập micro. Vui lòng cấp quyền micro trong trình duyệt.",
    connectionError: "Mất kết nối dịch trực tiếp. Vui lòng thử lại.",
  },
  en: {
    brandName: "LiveBridge",
    navTranslate: "Translate",
    navHistory: "History",
    navCards: "Phrase Cards",
    speakerMode: "Speaker On",
    textOnlyMode: "Text Only",
    flipLayout: "Face-to-Face (180°)",
    standardLayout: "Standard View",
    anonymousOn: "Anonymous: On",
    anonymousOff: "Save History",
    anonymousNotice: "Anonymous mode active — nothing from this conversation is saved.",
    smartVadLabel: "Smart Speech Detection",
    darkMode: "Dark Mode",
    lightMode: "Light Mode",
    speakButton: "Tap to Speak",
    finishSpeaking: "Finish Speaking",
    listeningPrompt: "Listening to you…",
    translatingState: "Translating live…",
    completedState: "Translation complete",
    readyPrompt: "Choose languages and tap either microphone button to begin speaking.",
    swapLanguages: "Swap languages",
    searchLanguage: "Search 70+ languages...",
    pinnedLanguages: "Primary Languages",
    allLanguages: "All Languages",
    selectLanguage: "Select language",
    replayAudio: "Play",
    newConversation: "New Chat",
    exportPdf: "Export PDF",
    clearSession: "Clear Current",
    uploadAudio: "Audio File",
    transcribingAudio: "Transcribing audio...",
    historyEmptyTitle: "No saved conversations yet",
    historyEmptyDesc: "With Anonymous Mode off, completed turns automatically save here for playback and PDF export.",
    historyTitle: "Conversation History",
    turnsCount: "turns",
    deleteSession: "Delete",
    openSession: "Open",
    savedLocallyNote: "Stored privately in this browser · No sign-in required",
    speakerLabelA: "Speaker A",
    speakerLabelB: "Listener / B",
    cardsTitle: "Visual Phrase Cards",
    cardsSubtitle: "Create editable multi-layer SVG communication cards to customize text, colors, and layers.",
    cardTopicLabel: "Situation or topic",
    cardTopicPlaceholder: "e.g., Seafood allergy, Asking directions to train station...",
    cardPrimaryLabel: "Primary phrase",
    cardTranslatedLabel: "Translated phrase",
    generateCard: "Create Visual Card",
    generatingCard: "Creating card...",
    layersTitle: "Graphic Layers",
    editTextTitle: "Edit Card Text",
    layerColorLabel: "Background & Accent Color",
    exportSvg: "Download SVG",
    moveUp: "Move up",
    moveDown: "Move down",
    micPermissionError: "Microphone access denied. Please allow microphone permission in your browser.",
    connectionError: "Live translation connection interrupted. Please try again.",
  },
  ko: {
    brandName: "LiveBridge",
    navTranslate: "실시간 통역",
    navHistory: "대화 기록",
    navCards: "시각 카드",
    speakerMode: "스피커 켜짐",
    textOnlyMode: "텍스트만 보기",
    flipLayout: "마주보기 (180° 회전)",
    standardLayout: "기본 보기",
    anonymousOn: "익명 모드 켜짐",
    anonymousOff: "기록 저장 중",
    anonymousNotice: "익명 모드가 켜져 있어 이 대화 내용은 저장되지 않습니다.",
    smartVadLabel: "스마트 음성 감지",
    darkMode: "다크 모드",
    lightMode: "라이트 모드",
    speakButton: "말하기 시작",
    finishSpeaking: "말하기 완료",
    listeningPrompt: "음성을 듣고 있습니다…",
    translatingState: "실시간 번역 중…",
    completedState: "번역 완료",
    readyPrompt: "언어를 선택한 후 아래 마이크 버튼을 눌러 대화를 시작하세요.",
    swapLanguages: "언어 바꾸기",
    searchLanguage: "70개 이상 언어 검색...",
    pinnedLanguages: "주요 언어",
    allLanguages: "전체 언어",
    selectLanguage: "언어 선택",
    replayAudio: "다시 듣기",
    newConversation: "새 대화",
    exportPdf: "PDF 내보내기",
    clearSession: "현재 대화 지우기",
    uploadAudio: "오디오 파일",
    transcribingAudio: "오디오 인식 중...",
    historyEmptyTitle: "저장된 대화 기록이 없습니다",
    historyEmptyDesc: "익명 모드를 끄면 완료된 대화가 자동으로 저장되어 다시 듣거나 PDF로 저장할 수 있습니다.",
    historyTitle: "대화 기록",
    turnsCount: "회 대화",
    deleteSession: "삭제",
    openSession: "열기",
    savedLocallyNote: "이 브라우저에 안전하게 저장됨 · 로그인 불필요",
    speakerLabelA: "화자 A",
    speakerLabelB: "청자 / B",
    cardsTitle: "시각 소통 카드",
    cardsSubtitle: "문구, 색상, 레이어를 자유롭게 편집할 수 있는 SVG 소통 카드를 만들어 보세요.",
    cardTopicLabel: "상황 또는 주제",
    cardTopicPlaceholder: "예: 해산물 알레르기, 기차역 길 묻기, 영수증 요청...",
    cardPrimaryLabel: "기본 문구",
    cardTranslatedLabel: "번역된 문구",
    generateCard: "시각 카드 만들기",
    generatingCard: "카드 생성 중...",
    layersTitle: "그래픽 레이어",
    editTextTitle: "문구 편집",
    layerColorLabel: "배경 및 강조 색상",
    exportSvg: "SVG 다운로드",
    moveUp: "위로",
    moveDown: "아래로",
    micPermissionError: "마이크에 접근할 수 없습니다. 브라우저에서 마이크 권한을 허용해 주세요.",
    connectionError: "실시간 통역 연결이 끊어졌습니다. 다시 시도해 주세요.",
  },
};
