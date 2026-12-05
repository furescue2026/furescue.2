import { useLocalSearchParams } from "expo-router";

import { ApplicationDetailView } from "@/features/adoptions/ApplicationDetailView";

export default function AdoptionApplicationScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();

  return <ApplicationDetailView id={id ?? ""} />;
}
