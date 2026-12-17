import { create } from 'zustand';

export interface ChatMsg {
  id: number;
  /** note = 系统提示行(如「通话已结束 · 00:23」) */
  role: 'user' | 'agent' | 'note';
  text: string;
  /** 用户随消息发的附件名 */
  files?: string[];
}

interface AgentxChatState {
  msgs: ChatMsg[];
  /** 已经说过开场白的页面(每页只说一次) */
  introduced: Record<string, true>;
  /** AgentX 正在想(推荐问题条在这期间不让点) */
  thinking: boolean;
  add: (m: Omit<ChatMsg, 'id'>) => void;
  markIntroduced: (key: string) => void;
  setThinking: (thinking: boolean) => void;
}

let seq = 0;

/**
 * AgentX 的对话记录(假的,不持久化)。挂在 store 上而不是面板组件里:换页不丢,通话的字幕也往这里记,挂断后能回看。
 */
export const useAgentxChat = create<AgentxChatState>()(set => ({
  msgs: [],
  introduced: {},
  thinking: false,
  add: m => set(st => ({ msgs: [...st.msgs, { ...m, id: ++seq }] })),
  markIntroduced: key => set(st => ({ introduced: { ...st.introduced, [key]: true } })),
  setThinking: thinking => set({ thinking }),
}));
