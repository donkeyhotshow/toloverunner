/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { UI_LAYERS } from '../../constants';

/** Non-blocking overlay: the model, not the label, launches the run. */
export const CountdownScreen = () => (
    <div className="runner-start-card" data-testid="countdown" role="status" style={{ zIndex: UI_LAYERS.MODAL }}>
        <strong className="strip-paper">На старт!</strong>
    </div>
);
