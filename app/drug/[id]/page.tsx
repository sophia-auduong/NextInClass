import { DrugPage } from "@/components/App";
import { DRUGS, name } from "@/lib/data";
type P = { params: Promise<{ id: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => DRUGS.map(({ id }) => ({ id }));
export async function generateMetadata({ params }: P) { const { id } = await params; const d = DRUGS.find((x) => x.id === id)!; return { title: d.brand ? `${d.brand} (${d.generic})` : d.generic }; }
export default async function Page({ params }: P) { return <DrugPage id={(await params).id} />; }
