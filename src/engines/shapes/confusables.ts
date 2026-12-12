/**
 * Groups of characters that learners often mix up, by shape. The look-alikes
 * build checks that each lands among the others' nearest shapes (the quality
 * gate in scripts/shapes.mjs), and the look-alikes drill starts with them.
 *
 * No imports, so the Node build scripts can load this file as it is.
 */
export const CONFUSABLES: readonly string[] = [
  '己已巳',
  '未末',
  '土士',
  '日曰',
  '人入八',
  '戊戌戍',
  '天夫',
  '大太犬',
  '王玉主',
  '贝见',
  '甲由申田',
  '刀力',
  '千干于',
];
