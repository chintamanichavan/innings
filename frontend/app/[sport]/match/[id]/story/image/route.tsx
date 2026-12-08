// The match story as a picture: the scores, the win-chance swing with the turning balls
// numbered, and those balls in words.

import { ImageResponse } from "next/og";

import { C, Card, Figures, Frame, SIZE, fonts } from "@/components/infographics/image";
import { day } from "@/lib/format";
import { identity } from "@/lib/teams";
import { type Story, v1 } from "@/lib/v1";

const [W, H] = [1012, 330]; // the swing chart's box inside its card

function SwingPicture({ story }: { story: Story }) {
  const rows = story.swing.rows;
  const last = rows[rows.length - 1]?.seq ?? 1;
  const px = (seq: number) => 44 + (seq / last) * (W - 60);
  const py = (chance: number) => 14 + (1 - chance) * (H - 40);
  const step = Math.max(1, Math.floor(rows.length / 900));
  const line = rows.filter((_, index) => index % step === 0 || index === rows.length - 1);
  const points = line.map((row) => `${px(row.seq).toFixed(1)},${py(row.wp1).toFixed(1)}`).join(" ");
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      {[0, 0.5, 1].map((chance) => (
        <line
          key={chance}
          x1={44}
          x2={W - 16}
          y1={py(chance)}
          y2={py(chance)}
          stroke={C.rule}
          strokeWidth={chance === 0.5 ? 2 : 1}
        />
      ))}
      <polygon
        points={`${px(line[0].seq)},${py(0.5)} ${points} ${px(last)},${py(0.5)}`}
        fill={C.one}
        fillOpacity={0.1}
      />
      <polyline points={points} fill="none" stroke={C.one} strokeWidth={3} strokeLinejoin="round" />
      {story.turning.rows.map((ball, index) => {
        const after = rows.find((row) => row.seq === ball.seq);
        return after ? (
          <circle
            key={ball.seq}
            cx={px(ball.seq)}
            cy={py(after.wp1)}
            r={13}
            fill={C.ink}
            stroke={C.card}
            strokeWidth={3}
          />
        ) : null;
      })}
    </svg>
  );
}

export async function GET(_: Request, { params }: { params: Promise<{ sport: string; id: string }> }) {
  const { id } = await params;
  const story = await v1<Story>(`matches/${id}/story`);
  const m = story.match;
  const rows = story.swing.rows;
  const last = rows[rows.length - 1]?.seq ?? 1;
  return new ImageResponse(
    <Frame kicker={`${m.league} · ${day(m.date)}`} title={story.headline} sub={m.result}>
      <Figures
        items={[
          [m.team1, m.line1],
          [m.team2, m.line2],
        ]}
      />
      <Card title={`${m.team1}'s chance of winning, ball by ball (middle line: 50%)`}>
        <div style={{ display: "flex", position: "relative", width: W, height: H }}>
          <SwingPicture story={story} />
          {story.turning.rows.map((ball, index) => {
            const after = rows.find((row) => row.seq === ball.seq);
            if (!after) return null;
            const x = 44 + (ball.seq / last) * (W - 60);
            const y = 14 + (1 - after.wp1) * (H - 40);
            return (
              <div
                key={ball.seq}
                style={{
                  display: "flex",
                  position: "absolute",
                  left: x - 13,
                  top: y - 13,
                  width: 26,
                  height: 26,
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 15,
                  fontWeight: 600,
                  color: C.card,
                }}
              >
                {index + 1}
              </div>
            );
          })}
        </div>
      </Card>
      <Card title="The balls that turned it">
        {story.turning.rows.map((ball, index) => (
          <div
            key={ball.seq}
            style={{ display: "flex", gap: 14, fontSize: 21, alignItems: "baseline" }}
          >
            <span style={{ display: "flex", fontWeight: 600, width: 22 }}>{index + 1}</span>
            <span style={{ display: "flex", color: C.ink3, width: 230 }}>{ball.score}</span>
            <span style={{ display: "flex", flexGrow: 1, flexBasis: 0 }}>{ball.text}</span>
            <span style={{ display: "flex", color: C.ink3 }}>
              {identity(ball.swing > 0 ? m.team1 : m.team2).code} +
              {Math.round(Math.abs(ball.swing) * 100)}
            </span>
          </div>
        ))}
      </Card>
    </Frame>,
    { ...SIZE, fonts: await fonts(), headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
