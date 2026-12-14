"use client";

import { Box } from "lucide-react";
import { useState } from "react";

import { AnimalModelViewer } from "@/components/admin/animals/animal-model-viewer";

/**
 * "See 3D" trigger for a published feed post. The viewer is only mounted after
 * a click, so the feed does not load the model-viewer library or the `.glb`
 * until the resident asks for it.
 */
export function FeedModelButton({
  animalId,
  name,
}: {
  animalId: string;
  name: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="absolute bottom-2 right-2 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[0.75rem] font-semibold text-moss shadow-sm backdrop-blur transition-colors hover:bg-white"
        aria-label={`See ${name} in 3D`}
      >
        <Box className="h-3.5 w-3.5" strokeWidth={2} />
        See 3D
      </button>

      {open && (
        <AnimalModelViewer
          animalId={animalId}
          title={name}
          src={`/api/animals/${animalId}/model3d`}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
