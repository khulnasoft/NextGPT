import { useMemo } from "react";
import { useAccessStore, useAppConfig } from "../store";
import { collectModelsWithDefaultModel } from "./model";

export function useAllModels() {
  const customModels = useAccessStore((state) => state.customModels);
  const defaultModel = useAccessStore((state) => state.defaultModel);
  const configModels = useAppConfig((state) => state.models);
  const configCustomModels = useAppConfig((state) => state.customModels);
  const models = useMemo(() => {
    return collectModelsWithDefaultModel(
      configModels,
      [configCustomModels, customModels].join(","),
      defaultModel,
    );
  }, [customModels, defaultModel, configCustomModels, configModels]);

  return models;
}
