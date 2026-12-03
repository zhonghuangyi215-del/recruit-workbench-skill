
import { statusKeyOf } from "./derive";

const POSITION_STATUS_ORDER = { open: 0, paused: 1, closed: 2 };
const POSITION_PRIORITY_ORDER = { P0: 0, P1: 1, P2: 2 };
const CANDIDATE_STATUS_ORDER = { todo: 0, doing: 1, pending: 2, hired: 2, fail: 3 };

/**
 * 岗位默认排序：在招、暂停、关闭、未知；同状态按 P0、P1、P2、未知。
 * 相同优先级返回 0，以保留输入数组的原有相对顺序。
 */
export function comparePositions(left, right) {
  const statusDiff = (POSITION_STATUS_ORDER[left?.status] ?? 3) - (POSITION_STATUS_ORDER[right?.status] ?? 3);
  if (statusDiff) return statusDiff;
  return (POSITION_PRIORITY_ORDER[left?.priority] ?? 3) - (POSITION_PRIORITY_ORDER[right?.priority] ?? 3);
}

/**
 * 候选人默认排序：待安排、进行中、其他、淘汰。
 * 状态口径统一复用 statusKeyOf 与调用方提供的岗位流程。
 */
export function compareCandidates(left, right, flowOfCandidate) {
  const leftStatus = statusKeyOf(left, flowOfCandidate(left));
  const rightStatus = statusKeyOf(right, flowOfCandidate(right));
  return (CANDIDATE_STATUS_ORDER[leftStatus] ?? 2) - (CANDIDATE_STATUS_ORDER[rightStatus] ?? 2);
}
