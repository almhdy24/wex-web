// findBy*/waitFor default to 1 s. With ~150 test files running in parallel workers on a small machine that is too
// short for slow-but-correct pages; a genuinely missing element still fails, only 5 s later.
import { configure } from '@testing-library/react';

configure({ asyncUtilTimeout: 5000 });
