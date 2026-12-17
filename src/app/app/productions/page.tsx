import { ProductionsList } from "@/components/views/productions";

export const instant = false;
export const metadata = { title: "Productions" };

export default function ProductionsPage() {
  return <ProductionsList />;
}
