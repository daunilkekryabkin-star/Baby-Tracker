import { createContext, useContext, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";

type Baby = {
  id: number;
  telegramChatId: string | null;
  name: string;
  birthDate: string;
  createdAt: string;
};

type BabyContextType = {
  babies: Baby[];
  selectedBaby: Baby | undefined;
  selectedBabyId: number | undefined;
  setSelectedBabyId: (id: number) => void;
  isLoading: boolean;
};

const BabyContext = createContext<BabyContextType>({
  babies: [],
  selectedBaby: undefined,
  selectedBabyId: undefined,
  setSelectedBabyId: () => {},
  isLoading: true,
});

export function BabyProvider({ children }: { children: React.ReactNode }) {
  const { data: babies = [], isLoading } = useQuery<Baby[]>({
    queryKey: ["/api/babies"],
  });

  const [selectedBabyId, setSelectedBabyId] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (babies.length > 0 && !selectedBabyId) {
      const saved = localStorage.getItem("selectedBabyId");
      if (saved) {
        const id = Number(saved);
        if (babies.some((b) => b.id === id)) {
          setSelectedBabyId(id);
          return;
        }
      }
      setSelectedBabyId(babies[0].id);
    }
  }, [babies, selectedBabyId]);

  useEffect(() => {
    if (selectedBabyId) {
      localStorage.setItem("selectedBabyId", String(selectedBabyId));
    }
  }, [selectedBabyId]);

  const selectedBaby = babies.find((b) => b.id === selectedBabyId);

  return (
    <BabyContext.Provider
      value={{ babies, selectedBaby, selectedBabyId, setSelectedBabyId, isLoading }}
    >
      {children}
    </BabyContext.Provider>
  );
}

export function useBaby() {
  return useContext(BabyContext);
}
