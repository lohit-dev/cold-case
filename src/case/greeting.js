// What Marta says when she picks up, depending on what she remembers of the caller.

export function greetingFor(record) {
  if (record.solved) return "Detective. I told you everything already. What more could you possibly want?";
  if (record.calls > 0) return "You again, detective. Tell me you have something new, because I am tired.";
  return "Hello? ... Marta Voss. Do you have any idea what time it is? Who is this?";
}
