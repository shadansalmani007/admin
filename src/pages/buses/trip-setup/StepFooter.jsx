function StepFooter({
  canGoBack = false,
  onBack,
  onNext,
  onSaveDraft,
  onPublish,
  nextLabel = "Continue",
  isNextDisabled = false,
  nextDisabledReason = "",
  isSubmitting = false,
  isReviewStep = false,
}) {
  return (
    <div className="glass-panel p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="text-sm text-slate-500">
          {nextDisabledReason ? (
            <span className="font-medium text-amber-700">{nextDisabledReason}</span>
          ) : (
            "Only one major choice is shown at a time so the setup stays easy to follow."
          )}
        </div>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          {canGoBack ? (
            <button type="button" onClick={onBack} className="secondary-button">
              Back
            </button>
          ) : null}

          {isReviewStep ? (
            <>
              <button
                type="button"
                onClick={onSaveDraft}
                disabled={isSubmitting}
                className="secondary-button disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Saving..." : "Save as Draft"}
              </button>
              <button
                type="button"
                onClick={onPublish}
                disabled={isSubmitting}
                className="primary-button disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Publishing..." : "Publish Trip"}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onNext}
              disabled={isNextDisabled}
              className="primary-button disabled:cursor-not-allowed disabled:opacity-60"
              title={isNextDisabled ? nextDisabledReason : ""}
            >
              {nextLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default StepFooter;
