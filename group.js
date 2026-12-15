// ---------- CONFIG ----------
const GROUP_CONFIG = {
  panelPosition: { bottom: "16px", right: "16px" },
  topRoles: 3,
};
// Roblox is renaming groups to "communities", so both URLs are matched.
const GROUP_PATH = bxPath(["groups", "communities"]);

// Looks up a username, then checks whether that user is in this group.
async function groupFindMember(groupId, username) {
  const found = await postJson("https://users.roblox.com/v1/usernames/users", {
    usernames: [username],
    excludeBannedUsers: false,
  });
  const user = found.data?.[0];
  if (!user) return `No user named “${username}”.`;

  const { data } = await getJson(`https://groups.roblox.com/v2/users/${user.id}/groups/roles`);
  const hit = data.find((x) => x.group.id === Number(groupId));
  return hit
    ? `${user.name} is in this group as “${hit.role.name}”.`
    : `${user.name} is not in this group.`;
}

BX_FEATURES.push({
  id: "group",
  match: (path) => GROUP_PATH.test(path),
  async run(settings, ctx) {
    if (!settings.showGroupPanel) return;
    const id = location.pathname.match(GROUP_PATH)[1];

    const g = await getJson(`https://groups.roblox.com/v1/groups/${id}`);
    let roles = [];
    try {
      roles = (await getJson(`https://groups.roblox.com/v1/groups/${id}/roles`)).roles || [];
    } catch (err) {
      console.error(BX.tag, "roles failed", err);
    }

    const panel = await createPanel("bloxtra-group", "Group", GROUP_CONFIG.panelPosition, settings);
    bxRecordRecent("group", id, g.name, settings);

    const title = document.createElement("b");
    title.textContent = g.name;
    panel.body.append(title);
    panel.body.append(makeRow("Members", fmt(g.memberCount)));
    panel.body.append(
      makeRow(
        "Owner",
        g.owner ? `${g.owner.displayName || g.owner.username} (@${g.owner.username})` : "No owner"
      )
    );
    panel.body.append(makeRow("Joining", g.publicEntryAllowed ? "Open to join" : "Approval required"));
    if (g.isLocked) panel.body.append(makeRow("Status", "Locked"));
    if (g.hasVerifiedBadge) panel.body.append(makeRow("Verified", "Yes"));

    if (roles.length) {
      panel.body.append(makeRow("Roles", fmt(roles.length)));
      const top = roles
        .filter((r) => r.rank > 0) // skip the Guest role
        .sort((a, b) => b.memberCount - a.memberCount)
        .slice(0, GROUP_CONFIG.topRoles);
      for (const r of top) panel.body.append(makeRow(`  ${r.name}`, fmt(r.memberCount)));
    }

    const status = makeStatus();
    panel.body.append(makeButton("Copy Group ID", () => copyText(id, status, "Group ID")));

    if (settings.showGroupLookup) {
      const input = makeInput("text", "Find member by username");
      const run = async () => {
        const name = input.value.trim();
        if (!name) return;
        status.textContent = "Looking up...";
        try {
          status.textContent = await groupFindMember(id, name);
        } catch (err) {
          status.textContent = "Couldn't look that up (try again in a moment).";
          console.error(BX.tag, err);
        }
      };
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") run();
      });
      panel.body.append(input, makeButton("Find member", run));
    }
    panel.body.append(status);

    if (ctx.isStale()) return;
    document.body.appendChild(panel.el);
  },
});
