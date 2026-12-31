import { notFound } from "next/navigation";
import { StadiumCharacterLab } from "@workspace/ui/components/stadium-character-lab";

export const metadata = {
  title: "Character Lab — Barcelona Beyond the Stands",
};

export default function CharacterLabPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <StadiumCharacterLab />;
}
