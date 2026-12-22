import { GuardModuleView } from "@/components/guard/guard-module-views";

export default async function GuardSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  return <GuardModuleView section={section} />;
}
