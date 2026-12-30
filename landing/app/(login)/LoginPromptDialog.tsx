"use client";

import { ReactElement } from "react";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/app/(login)/authStore";
import { useAuthHelper } from "@/app/(login)/authHelper";
import { useContent } from "@/Provider/ContentProvider";

function LoginPromptDialog(): ReactElement {
  const { t } = useContent();
  const { isLoggedIn, openLoginPrompt, setOpenLoginPrompt } = useAuthStore();
  const { handleLogin } = useAuthHelper();

  if (isLoggedIn) {
    return <></>;
  }

  const handleKeepExploring = () => {
    setOpenLoginPrompt(false);
  };

  return (
    <Dialog open={openLoginPrompt} onOpenChange={setOpenLoginPrompt}>
      <div>
        <h3 className="font-bold text-xl">{t("login", "promptDialog.title")}</h3>
        <p className="text-sm text-gray-600 mt-1">{t("login", "promptDialog.description")}</p>
      </div>

      <DialogFooter className="mt-5">
        <Button variant="outline" className="flex-1" onClick={handleKeepExploring}>
          {t("login", "promptDialog.keepExploring")}
        </Button>

        <Button className="flex-1" onClick={handleLogin}>
          {t("login", "promptDialog.proceedToLogin")}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export default LoginPromptDialog;
