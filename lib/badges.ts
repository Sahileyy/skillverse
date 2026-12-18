export type BadgeTier = {
  id: string;
  name: string;
  minXp: number;
  icon: string;
  color: string;
  bgColor: string;
  description: string;
};
export const BADGE_TIERS: BadgeTier[] = [
  {
    id: "bronze",
    name: "Bronze Scholar",
    minXp: 0,
    icon: "",
    color: "text-blue-800",
    bgColor: "bg-blue-50",
    description: "Participation level. Not a skill credential.",
  },
  {
    id: "silver",
    name: "Silver Explorer",
    minXp: 100,
    icon: "",
    color: "text-slate-800",
    bgColor: "bg-slate-100",
    description: "Participation level. Not a skill credential.",
  },
  {
    id: "gold",
    name: "Gold Practitioner",
    minXp: 250,
    icon: "",
    color: "text-blue-700",
    bgColor: "bg-blue-100",
    description: "Participation level. Not a skill credential.",
  },
  {
    id: "platinum",
    name: "Platinum Architect",
    minXp: 500,
    icon: "",
    color: "text-indigo-700",
    bgColor: "bg-indigo-50",
    description: "Participation level. Not a skill credential.",
  },
];
export function getBadgeForXp(xp = 0) {
  return (
    [...BADGE_TIERS].reverse().find((tier) => xp >= tier.minXp) ??
    BADGE_TIERS[0]
  );
}
export function getNextBadge(xp = 0) {
  const nextBadge = BADGE_TIERS.find((tier) => tier.minXp > xp) ?? null;
  return { nextBadge, xpNeeded: nextBadge ? nextBadge.minXp - xp : 0 };
}
