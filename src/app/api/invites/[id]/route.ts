import { NextResponse } from "next/server";
import { formatHandle } from "@/packages/merkliste/handle";
import { isValidInviteId } from "@/packages/merkliste/invite";
import { readMerklisteInvite } from "@/packages/merkliste/invite-store";

type RouteContext = {
  params: Promise<{ id: string }>;
};

/** Public preview of an Einladung (Handle only — no Write token). */
export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidInviteId(id)) {
    return NextResponse.json(
      { error: "Ungültige Einladung" },
      { status: 400 },
    );
  }
  const invite = await readMerklisteInvite(id);
  if (!invite) {
    return NextResponse.json(
      { error: "Einladung nicht gefunden" },
      { status: 404 },
    );
  }
  return NextResponse.json({
    id: invite.id,
    handle: formatHandle(invite.from),
    from: {
      displayName: invite.from.displayName,
      nameTag: invite.from.nameTag,
      shareCode: invite.from.shareCode,
    },
    accepted: Boolean(invite.acceptedAt),
    revoked: Boolean(invite.revokedAt),
  });
}
