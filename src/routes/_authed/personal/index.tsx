import { preloadAssets } from "@/lib/utils";
import { createFileRoute } from "@tanstack/solid-router";
import { PersonalHall } from "./-hall/PersonalHall";

export const Route = createFileRoute("/_authed/personal/")({
  staticData: { scene: "personal" },
  loader: ({ route }) => ({ links: preloadAssets(route.id) }),
  head: ({ loaderData }) => ({ links: loaderData!.links }),
  component: PersonalHall,
});
