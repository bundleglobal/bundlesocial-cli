import type { Command } from "commander";
import type { PostSetQueueData } from "bundlesocial";
import { safeAction } from "../program";
import { createContext, resolveTeamId } from "../context";
import { CliError, emitResult } from "../output";

type QueueSlot = NonNullable<PostSetQueueData["requestBody"]>["slots"][number];

const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"] as const;

/** `"monday 09:00"` or `"mon 09:00"` into a slot. */
function parseSlot(raw: string): QueueSlot {
  const [dayInput = "", time = "", ...rest] = raw.trim().split(/\s+/);
  const name = dayInput.toUpperCase();
  const day = DAYS.find((candidate) => candidate === name || candidate.slice(0, 3) === name);
  if (!day || rest.length > 0 || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new CliError("INVALID_SLOT", `"${raw}" is not a slot. Use a day and a 24-hour time, e.g. "monday 09:00".`);
  }
  return { day, time };
}

export function registerQueueCommands(program: Command): void {
  program
    .command("queue:get")
    .summary("show the team's posting queue")
    .description("Show the team's posting queue: its time zone, weekly slots and the next free slots (UTC).")
    .action(
      safeAction(async (_opts: unknown, command: Command) => {
        const ctx = createContext(command.optsWithGlobals());
        const teamId = await resolveTeamId(ctx);
        emitResult(await ctx.client.post.postGetQueue({ teamId }), ctx.pretty);
      }),
    );

  program
    .command("queue:set")
    .summary("replace the team's posting queue")
    .description(
      "Replace the team's weekly posting slots. Pass every slot to keep: slots left out are removed. Posts that are already scheduled keep their dates.",
    )
    .requiredOption("--timezone <iana>", "time zone of the slots, e.g. Europe/Warsaw")
    .option("--slot <slot...>", 'a weekly slot, e.g. "monday 09:00" or "mon 09:00". Repeatable.')
    .option("--clear", "remove every slot, which turns the queue off")
    .action(
      safeAction(async (opts: { timezone: string; slot?: string[]; clear?: boolean }, command: Command) => {
        if (Boolean(opts.clear) === Boolean(opts.slot?.length)) {
          throw new CliError("INVALID_INPUT", "Pass at least one --slot, or --clear to turn the queue off.");
        }
        const slots = (opts.slot ?? []).map(parseSlot);
        const ctx = createContext(command.optsWithGlobals());
        const teamId = await resolveTeamId(ctx);
        emitResult(await ctx.client.post.postSetQueue({ teamId, requestBody: { timezone: opts.timezone, slots } }), ctx.pretty);
      }),
    );
}
