import { invoke } from "@tauri-apps/api/core";

export type ElementKind = "text" | "shape" | "image" | "stat";
export type ShapeKind = "rect" | "rounded" | "circle" | "pill" | "line";
export type TransitionKind =
  | "none"
  | "fade"
  | "slideLeft"
  | "slideRight"
  | "slideUp"
  | "zoomIn"
  | "zoomOut"
  | "flip"
  | "blur";

export type AnimationKind =
  | "none"
  | "fadeIn"
  | "flyLeft"
  | "flyRight"
  | "flyUp"
  | "zoomPop"
  | "bounce"
  | "rotateIn"
  | "pulse";

export interface SlideElement {
  id: string;
  type: ElementKind;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  src?: string | null;
  shape?: ShapeKind | null;
  font_size: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  align: "left" | "center" | "right";
  color: string;
  bg?: string | null;
  border_color?: string | null;
  border_radius?: number | null;
  opacity?: number | null;
  rotation?: number | null;
  shadow?: boolean | null;
  locked?: boolean | null;
  animation: AnimationKind;
  anim_delay: number;
  anim_duration: number;
}

export interface SlideData {
  id: string;
  background: string;
  transition: TransitionKind;
  transition_duration: number;
  notes: string;
  elements: SlideElement[];
}

export interface DeckData {
  path: string | null;
  title: string;
  format: string;
  slides: SlideData[];
}

export interface AiRequest {
  provider?: string;
  base_url: string;
  api_key: string;
  model: string;
  system_prompt: string;
  user_prompt: string;
}

export const TRANSITIONS: Array<{ id: TransitionKind; vi: string; en: string }> = [
  { id: "none", vi: "Không hiệu ứng", en: "None" },
  { id: "fade", vi: "Mờ dần (Fade)", en: "Fade" },
  { id: "slideLeft", vi: "Trượt từ phải sang", en: "Slide Left" },
  { id: "slideRight", vi: "Trượt từ trái sang", en: "Slide Right" },
  { id: "slideUp", vi: "Trượt từ dưới lên", en: "Slide Up" },
  { id: "zoomIn", vi: "Phóng to (Zoom In)", en: "Zoom In" },
  { id: "zoomOut", vi: "Thu nhỏ (Zoom Out)", en: "Zoom Out" },
  { id: "flip", vi: "Lật 3D (Flip)", en: "3D Flip" },
  { id: "blur", vi: "Làm mờ chuyển cảnh", en: "Blur Morph" },
];

export const ANIMATIONS: Array<{ id: AnimationKind; vi: string; en: string }> = [
  { id: "none", vi: "Không", en: "None" },
  { id: "fadeIn", vi: "Hiện dần (Fade In)", en: "Fade In" },
  { id: "flyLeft", vi: "Bay từ trái vào", en: "Fly In Left" },
  { id: "flyRight", vi: "Bay từ phải vào", en: "Fly In Right" },
  { id: "flyUp", vi: "Bay từ dưới lên", en: "Fly In Bottom" },
  { id: "zoomPop", vi: "Bật phóng (Zoom Pop)", en: "Zoom Pop" },
  { id: "bounce", vi: "Nảy mềm (Bounce)", en: "Bounce" },
  { id: "rotateIn", vi: "Xoay xuất hiện", en: "Rotate In" },
  { id: "pulse", vi: "Nhịp sáng (Pulse)", en: "Pulse" },
];

export const BG_PRESETS: Array<{ label: string; value: string }> = [
  { label: "Trắng tinh", value: "#ffffff" },
  { label: "Xám sáng", value: "#f8fafc" },
  { label: "Giấy ấm", value: "#fefce8" },
  { label: "Đêm Navy", value: "linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)" },
  { label: "Cam Hoàng Hôn", value: "linear-gradient(135deg, #ea580c 0%, #f59e0b 100%)" },
  { label: "Ngọc Lục Bảo", value: "linear-gradient(135deg, #065f46 0%, #10b981 100%)" },
  { label: "Tím Công Nghệ", value: "linear-gradient(135deg, #312e81 0%, #7c3aed 100%)" },
  { label: "Xanh Đại Dương", value: "linear-gradient(135deg, #0c4a6e 0%, #0284c7 100%)" },
  { label: "Đỏ Đô Trang Trọng", value: "linear-gradient(135deg, #7f1d1d 0%, #dc2626 100%)" },
  { label: "Đen Tối Giản", value: "linear-gradient(135deg, #09090b 0%, #27272a 100%)" },
];

let uidCounter = 1;
export function nextId(prefix = "el"): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
}

export const slideApi = {
  getInitialFile: () => invoke<string | null>("get_initial_file"),
  open: (path: string) => invoke<DeckData>("slide_open", { path }),
  save: (path: string, deck: DeckData, format: string) =>
    invoke<string>("slide_save", { path, deck, format }),
  readImage: (path: string) => invoke<string>("slide_read_image", { path }),
  aiChat: (request: AiRequest) => invoke<string>("slide_ai_chat", { request }),
};
