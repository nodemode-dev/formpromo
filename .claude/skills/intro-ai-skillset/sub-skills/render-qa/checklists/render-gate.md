# Render Gate

Run before delivery. Every line is a measurement with a number attached, not an
impression. A line that cannot be measured is answered not-applicable with a
reason.

## Continuity

- [ ] Every frame rendered. The count on disk equals the expected count exactly.
      A missing frame is a renderer or seek failure, not a rounding difference.
- [ ] Pop count is zero. A pop is a frame whose adjacent-frame difference exceeds
      roughly twice the mean of its two neighbours, above a noise floor.
- [ ] Every pop that is accepted rather than fixed has a stated cause and a
      stated reason for accepting it.
- [ ] No frame is entirely empty inside the motion span unless emptiness is the
      designed state at that moment.

## Timing

- [ ] Frame count and frame rate are both reported, and the duration in seconds
      is computed from them rather than intended.
- [ ] Where an exact duration was requested, it matches to the frame.
- [ ] The velocity profile is a single smooth arc for a one-shot piece. Two peaks
      with a trough between them means the time allocation is wrong.
- [ ] Motion decays to rest before any hold begins. A hold that starts while the
      artwork is still moving reads as a freeze.
- [ ] Any hold is verified static: adjacent-frame difference across the hold span
      is zero.

## Loop, if it loops

- [ ] The wrap difference between the last frame and the first is zero, not
      merely small.
- [ ] The velocity across the seam matches, so the loop does not visibly pause or
      jerk at the join even when the frames match.
- [ ] The loop has been watched at least three times in succession. Seams are
      easiest to see on the second pass.

## Fidelity, where source artwork exists

- [ ] Each supplied pose is compared against its rendered equivalent at matched
      aspect and size, on drawn pixels only.
- [ ] Mean absolute difference is reported per key.
- [ ] Any key that disagrees while its neighbours match has been investigated as a
      bug rather than accepted as a difference of rendering.
- [ ] Colour is verified, not assumed. Gradients, opacities and stroke weights all
      match the source unless the brief asked for a change.

## End state

- [ ] The last frame is what the brief said it should be: a held pose, nothing, a
      handoff, or a loop seam.
- [ ] For a piece that dissolves to nothing, the final frame is measurably empty.
- [ ] For a piece that hands over to an app, the final pose matches whatever the
      app shows next, so the handoff does not jump.

## Delivery

- [ ] The animation has been opened and played in a browser, not only rendered.
- [ ] It has been played twice in a row, since replay reveals state that did not
      reset.
- [ ] Reduced motion has been checked by simulating the preference, and the result
      is still coherent rather than broken.
- [ ] File sizes are reported.
- [ ] A preview video exists so the user can watch without opening anything.

## Failing the gate

Fix the cause. A pop, a seam or a lurch each have specific causes documented in
`references/failure-modes.md` at the pack root. Smoothing over a defect usually
leaves the underlying bug in place to reappear somewhere less obvious.
