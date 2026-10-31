import React, { useState } from "react";
import { ResultsView } from "../components/ResultsView";
import { useAppContext } from "../state/useAppContext";
import { ChaptersIntroModal } from "../components/ChaptersIntroModal";

export interface ChatChaptersScreenProps {
  onClose?: () => void;
}

const CHAPTERS_INTRO_KEY = "sara_chapters_intro_seen_v1";

export const ChatChaptersScreen: React.FC<ChatChaptersScreenProps> = ({ onClose }) => {
  const [isIntroOpen, setIsIntroOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(CHAPTERS_INTRO_KEY) !== "true";
    } catch {
      return false;
    }
  });

  const handleCloseIntro = () => {
    try {
      localStorage.setItem(CHAPTERS_INTRO_KEY, "true");
    } catch {
      // ignore
    }
    setIsIntroOpen(false);
  };

  const {
    photos,
    engineOutput,
    readingPhase,
    failedBatches,
    receiptModel,
    setReceiptModel,
    duplicateReviewError,
    setDuplicateReviewError,
    handleRetryFailedBatches,
    handleUpdateRow,
    handleChangeCostCenter,
    handleAddFiles,
    handleNewPile,
  } = useAppContext();

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-hidden flex flex-col bg-white relative">
      <ResultsView
        photos={photos}
        computedRows={engineOutput.computedRows}
        merchantTiles={engineOutput.merchantTiles}
        reconciliation={engineOutput.reconciliation}
        readingPhase={readingPhase}
        failedBatches={failedBatches}
        receiptModel={receiptModel}
        onReceiptModelChange={(model) => {
          setReceiptModel(model);
          setDuplicateReviewError(null);
        }}
        duplicateReviewError={duplicateReviewError}
        onRetryFailedBatches={handleRetryFailedBatches}
        onUpdateRow={handleUpdateRow}
        onChangeCostCenter={handleChangeCostCenter}
        onAddFiles={handleAddFiles}
        onNewPile={handleNewPile}
        onBack={onClose}
        isEmbedded={true}
      />

      {/* First-Time Welcome Intro Modal */}
      <ChaptersIntroModal isOpen={isIntroOpen} onClose={handleCloseIntro} />
    </div>
  );
};

export default ChatChaptersScreen;
