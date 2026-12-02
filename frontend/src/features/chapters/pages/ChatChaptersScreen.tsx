import React from "react";
import { ResultsView } from "../components/ResultsView";
import { useAppContext } from "../state/useAppContext";
import { ChaptersIntroModal } from "../components/ChaptersIntroModal";
import { useFeatureIntroModal } from "../../../app/hooks/useFeatureIntroModal";

export interface ChatChaptersScreenProps {
  onClose?: () => void;
}

export const ChatChaptersScreen: React.FC<ChatChaptersScreenProps> = ({ onClose }) => {
  const { isOpen: isIntroOpen, closeIntro: handleCloseIntro } = useFeatureIntroModal("chapters");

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
    handleReplaceDocumentChapters,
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
        onReplaceDocumentChapters={handleReplaceDocumentChapters}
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
