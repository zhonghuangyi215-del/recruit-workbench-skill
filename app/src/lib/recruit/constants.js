
// 招聘跟进工作台 · 常量与枚举（v2：每岗位自定义面试流程，含面试官）

/** 环节类型（全系统统一；顺序约束见 PositionDialog / validate） */
export const STAGE_TYPE_LABEL = {
  screening: "初筛",
  phone: "电筛",
  biz1: "业务初试",
  biz2: "业务复试",
  hr: "HR面试",
  extra: "加签面试",
};

/** 固定顺序类型：初筛 → 电筛(可选) → 业务初试 */
export const NON_DATE_TYPES = ["screening", "phone"]; // 不选时间，仅有 待安排/进行中/通过
export const FIXED_HEAD_MAX = 3; // 前段最多 3 个环节（含可选电筛）

/** 部门字典关联面试官的环节：初筛 / 业务初试 / 业务复试 / HR 面试 */
export const DEPT_STAGE_TYPES = ["screening", "biz1", "biz2", "hr"];

/** 每类环节可选的状态：待安排/进行中/通过/淘汰（初筛/电筛不记日期） */
export function stageOptions(type) {
  void type;
  return ["todo", "doing", "pass", "fail"];
}

export const STATUS_LABEL = {
  todo: "待安排",
  doing: "进行中",
  pass: "通过",
  fail: "淘汰",
  skip: "跳过", // 兼容旧数据展示，新建入口已移除
};

export const POS_STATUS_LABEL = { open: "在招", paused: "暂停", closed: "关闭" };
export const PRIORITIES = ["P0", "P1", "P2"];
export const VERDICT_LABEL = { pass: "全流程通过", fail: "已淘汰", doing: "推进中" };

/** 全流程通过后的最终决策 */
export const DECISION_LABEL = { hired: "录用", rejected: "未录用" };

export const DEFAULT_TODO_ALERT_WORKDAYS = 3;

export const DEFAULT_REASON_GROUPS = [
  { name: "能力经验", keywords: ["能力", "经验", "深度", "技术", "不匹配", "差距"] },
  { name: "硬性条件", keywords: ["学历", "年限", "证书", "专业", "不符", "大专"] },
  { name: "稳定性", keywords: ["跳槽", "稳定", "频繁", "空窗"] },
  { name: "薪资", keywords: ["薪资", "期望", "预算", "package", "涨幅"] },
  { name: "软素质", keywords: ["沟通", "表达", "态度", "主动", "软素质"] },
  { name: "到岗时间", keywords: ["到岗", "入职时间", "周期", "太晚"] },
  { name: "流程原因", keywords: ["暂停", "取消", "冻结", "HC", "编制"] },
  { name: "候选人放弃", keywords: ["放鸽子", "失联", "放弃", "拒绝", "不接"] },
];

// 状态徽标样式
export const STATUS_CLS = {
  todo: "bg-gray-100 text-gray-600 border-gray-200",
  doing: "bg-blue-50 text-blue-600 border-blue-200",
  pass: "bg-green-50 text-green-700 border-green-200",
  fail: "bg-red-50 text-red-600 border-red-200",
  skip: "bg-gray-50 text-gray-400 border-gray-200",
  none: "bg-white text-gray-300 border-dashed border-gray-200",
};

export const VERDICT_CLS = {
  pass: "bg-green-50 text-green-700 border-green-200",
  fail: "bg-red-50 text-red-600 border-red-200",
  doing: "bg-gray-100 text-gray-600 border-gray-200",
};

export const PRIORITY_CLS = {
  P0: "bg-red-50 text-red-600 border-red-200",
  P1: "bg-amber-50 text-amber-600 border-amber-200",
  P2: "bg-gray-100 text-gray-500 border-gray-200",
};
