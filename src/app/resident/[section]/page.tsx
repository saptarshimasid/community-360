import { ResidentModuleView } from "@/components/resident/resident-module-views";

export default async function ResidentSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  return <ResidentModuleView section={section} />;
}
