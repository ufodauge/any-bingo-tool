import "react";

declare module "react" {
  interface ViewTransitionPseudoElement {
    animate(
      keyframes: Keyframe[] | PropertyIndexedKeyframes,
      options?: KeyframeAnimationOptions,
    ): Animation;
  }

  interface ViewTransitionInstance {
    group: ViewTransitionPseudoElement;
    imagePair: ViewTransitionPseudoElement;
    old: ViewTransitionPseudoElement;
    new: ViewTransitionPseudoElement;
  }
}
