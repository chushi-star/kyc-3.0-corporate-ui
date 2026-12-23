import type { Role } from './data';

/**
 * 表单值袋:demo 里所有字段都平铺在 `S.f` 上(含按人员 / 问卷动态拼出的 key,如 `pid_<id>`、`q_fi_s0_type`),
 * 取值有字符串、多选数组、勾选布尔。key 是动态的,所以不做逐字段类型。
 */
export type Fields = Record<string, any>;

export interface Person {
  id: string;
  /** 填表人本人 */
  me?: boolean;
  name: string;
  email: string;
  phone: string;
  roles: Role[];
  /** 持股比例(百分数字符串),UBO 才有意义 */
  own: string;
  dob?: string;
  nat?: string;
  /** 居住国家 / 地区(ISO 码);和国籍同一口径,纯法定代表人不收 */
  res?: string;
  /** 职位:授权签署人必填,随关联人一起提交给下游(12-14 决定) */
  title?: string;
  /** 「职位」这一格还是按角色自动回填的(客户改过就是 false,不再覆盖;12-16 决定) */
  titleAuto?: boolean;
  /** 证件有效期(YYYY-MM-DD);交了身份证明的关联人必填,上传后由读件带入 */
  idExp?: string;
  /** 预填来源(如 'your ID'、'annual report') */
  pre?: string;
  /** 用户自己加的 / 从文件识别的:只有这些可删 */
  add?: boolean;
  /** 不是填表人的授权签署人:验证链接的状态 */
  inv?: 'sent' | 'done';
}

/** 已上传文件:文件名 + 字节数(上传是模拟的,只记这两样) */
export interface UploadedFile { n: string; size: number }

/** 活体:厂商(由 Vision X 定,本端不选不换)、是否失败。12-15:厂商回传失败即终态,不计次、不重试 */
export interface Liveness { v: string; failed: boolean }

/** 认证通过后的追加服务:sel 正在选 / sub 已提交 CRRM 审核中 / skip 暂不需要 */
export interface AddServices { sel: string[]; sub: string[]; skip?: boolean }

export type ReviewStatus = 'review' | 'rfi' | 'approved';

/** 不受理页的内容:原因 + 返回去改的位置 */
export interface Rejection { msg: string; back: string }

/**
 * 企业 KYC 的全部业务状态(对应 demo 的 `S`,去掉了只属于渲染的 route / sheet / toast / err / busy)。
 * 路由由 TanStack Router 管,弹层 / 报错 / 上传中这类界面态归各页组件自己。
 */
export interface KycState {
  f: Fields;
  services: string[];
  partner: boolean;
  done: Record<string, boolean>;
  /** AgentX 已预填、待用户确认的清单项 */
  pre: Record<string, number>;
  people: Person[];
  files: Record<string, UploadedFile[]>;
  status: ReviewStatus | null;
  ref: string | null;
  subAt: string | null;
  /** CSG 审核结论 */
  csg: 'ok' | null;
  /** CRRM 风险评级 */
  crrm: 'high' | 'low' | null;
  eddRes: 'approved' | 'rejected' | null;
  /** 审批后 CRRM 定的可提供服务;审批前为 null(= 客户申请的服务) */
  offered: string[] | null;
  add: AddServices;
  rej: Rejection | null;
  lv: Liveness;
  /** 存盘后要回到的页面(从复核页「修改」进来时回复核页) */
  ret: string | null;
  /** 本人核验结束后要回到的页面(人员页发起时) */
  ret2: string | null;
  /** 风险认知评估当前题号 */
  raqI: number;
  /** 下一次证件核验 Vision X 要给出的结论(演示用,客户看不到) */
  authNext: string | null;
  /** 税务居住地已按注册国预填过:填过一次就不再回填,用户改掉 / 清空以用户为准 */
  taxPre: string | null;
  /** 12-23:「一次全部上传」里分不出是哪份公司文件的(客户指派到某一格或删掉);旧存档没有这一项 */
  unsorted?: UploadedFile[];
}

export function freshState(): KycState {
  return {
    f: {},
    services: [],
    partner: false,
    done: {},
    pre: {},
    people: [],
    files: {},
    status: null,
    ref: null,
    subAt: null,
    csg: null,
    crrm: null,
    eddRes: null,
    offered: null,
    add: { sel: [], sub: [] },
    rej: null,
    lv: { v: 'shufti', failed: false },
    ret: null,
    ret2: null,
    raqI: 0,
    authNext: null,
    taxPre: null,
    unsorted: [],
  };
}
