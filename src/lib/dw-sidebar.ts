
export interface DwMember {
  kind?: string;
  installedPackage?: { name: string; teamAvatar?: { url: string; crop?: string }; teamEmoji?: string };
}

export function isDwMember(member: DwMember): boolean {
  return member.kind === "digital-worker" || Boolean(member.installedPackage);
}

export function isDwSection(members: readonly DwMember[]): boolean {
  return members.some(isDwMember);
}

export function dwEntryBot<T extends { id: string; chiefOfStaff?: boolean }>(members: readonly T[]): T {
  return members.find((member) => member.chiefOfStaff) ?? members[0]!;
}

export function dwDisplayName(members: readonly DwMember[], sectionName: string): string {
  return members.find((member) => member.installedPackage?.name)?.installedPackage?.name ?? sectionName;
}

export type DwAvatar =
  | { kind: "image"; url: string; crop: "circle" | "rounded" | "square" }
  | { kind: "emoji"; emoji: string }
  | { kind: "entry" };

export function dwAvatar(members: readonly DwMember[]): DwAvatar {
  const avatarUrls = new Set(members.flatMap((member) => member.installedPackage?.teamAvatar ? [member.installedPackage.teamAvatar.url] : []));
  if (avatarUrls.size === 1) {
    const avatar = members.find((member) => member.installedPackage?.teamAvatar)!.installedPackage!.teamAvatar!;
    const crop = avatar.crop === "rounded" || avatar.crop === "square" ? avatar.crop : "circle";
    return { kind: "image", url: avatar.url, crop };
  }
  const emojis = new Set(members.flatMap((member) => member.installedPackage?.teamEmoji ? [member.installedPackage.teamEmoji] : []));
  if (emojis.size === 1) return { kind: "emoji", emoji: [...emojis][0]! };
  return { kind: "entry" };
}

export interface DwSkillChip {
  label: string;
  count: number;
}

export interface DwSkillChips {
  chips: DwSkillChip[];
  more: number;
}

export function dwSkillChips(members: readonly { title: string }[], max = 3): DwSkillChips {
  const order: string[] = [];
  const counts = new Map<string, number>();
  for (const member of members) {
    const label = member.title.trim();
    if (!label) continue;
    if (!counts.has(label)) order.push(label);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const chips = order.map((label) => ({ label, count: counts.get(label)! }));
  return { chips: chips.slice(0, max), more: Math.max(0, chips.length - max) };
}

export type DwStatus =
  | { kind: "needsYou"; count: number }
  | { kind: "working"; title: string }
  | { kind: "idle" };

export interface DwMemberActivity {
  waiting: boolean;
  working: boolean;
  title: string;
  name: string;
}

export function dwStatus(members: readonly DwMemberActivity[]): DwStatus {
  const needsYou = members.filter((member) => member.waiting).length;
  if (needsYou > 0) return { kind: "needsYou", count: needsYou };
  const working = members.find((member) => member.working);
  if (working) return { kind: "working", title: working.title.trim() || working.name };
  return { kind: "idle" };
}

export function dwMemberOrder<T extends { id: string }>(members: readonly T[], entry: T): T[] {
  return [entry, ...members.filter((member) => member.id !== entry.id)];
}

export type DwMemberStatusLabel = "needsYou" | "working" | "idle";

export function dwMemberStatus(member: Pick<DwMemberActivity, "waiting" | "working">): DwMemberStatusLabel {
  if (member.waiting) return "needsYou";
  if (member.working) return "working";
  return "idle";
}
