export function authorizeKaggle(request) {
  if (request?.purpose !== "internal-research" ||
      request?.synthetic !== true ||
      request?.termsConfirmed !== true ||
      request?.paidFallback !== false ||
      request?.thirdPartyBenefit !== false ||
      request?.production !== false ||
      !Number.isInteger(request?.timeoutSeconds) ||
      request.timeoutSeconds < 60 || request.timeoutSeconds > 1800)
    throw new Error("Kaggle workload denied by research policy");
  return Object.freeze({provider:"kaggle",purpose:"internal-research",timeoutSeconds:request.timeoutSeconds,paidFallback:false});
}
