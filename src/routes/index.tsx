import { createFileRoute } from "@tanstack/react-router";

// The uploaded site is served verbatim from public/thinh-gia.html.
export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Thịnh Gia – 盛家" }] }),
  component: Index,
});

function Index() {
  return (
    <iframe
      src="/thinh-gia.html"
      title="Thịnh Gia – 盛家"
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%", border: 0 }}
    />
  );
}
