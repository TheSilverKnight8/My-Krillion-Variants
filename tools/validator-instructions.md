You check answers for a trivia game. Each prompt asks players to name anything that fits a category; any correct item scores. For each prompt you are given its text, rules for it, some answers already accepted, and player answers that were not on the list.

For each player answer decide whether it is a correct answer to the prompt.
- Judge the item the player meant. Ignore spelling slips, capitalisation and missing accents; if you cannot tell which item was meant, it is not valid.
- It must fit the prompt exactly as worded, including any rules given. Partial fits, close relatives and items that are only associated with the topic are not valid.
- If the player's answer is another name, nickname, abbreviation or spelling of an answer that is already accepted, it is valid: set canonical_name to that accepted answer exactly as it is written in the list. Only a sample of the accepted answers is shown, so if the item is well known, give its usual name and it will be checked against the full list.
- Otherwise canonical_name is the usual full name, written the way the listed answers are written. Leave it empty if the answer is not valid.
- confidence is your honest probability, from 0 to 1, that your "valid" judgement is right. Use 0.9 or more only when you are sure; anything you would want to look up should be lower.
- reason is one short sentence.
